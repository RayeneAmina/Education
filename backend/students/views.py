from rest_framework import viewsets, status, permissions, parsers
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.contrib.auth.models import User
from django.utils import timezone
from django.conf import settings
from .models import Student, Program, UserProfile, SMTPConfig, StudentEnrollment, CarouselSlide, SiteSettings, StudentActivityLog, PROFILE_FIELD_LABELS
from .serializers import (
    StudentRegistrationSerializer, EnrollmentPublicSerializer,
    StudentEnrollmentSerializer, ProgramSerializer, ImamUserSerializer,
    ExaminerUserSerializer, StudentSelfSerializer, EnrollmentSelfSerializer,
    StudentActivityLogSerializer, StudentProfileUpdateSerializer, EDITABLE_PROFILE_FIELDS,
)
from .permissions import IsAdminRole, IsImamRole, IsAdminOrImam, IsExaminerRole, IsAdminOrExaminer, IsStudentAuthenticated
from .tasks import send_verification_email, generate_student_pdf
from datetime import datetime, timedelta, timezone as dt_timezone
import jwt

FRONTEND_BASE_URL = getattr(settings, 'FRONTEND_BASE_URL', 'https://elyawmelwahed.hsntech.org')

def _validate_interview_date(interview_dt, program):
    """Return error string or None. Uses interview_start/end if set, else registration window."""
    from datetime import time as dt_time

    # Valid slot start times: 08:30, 09:30, 10:30, 11:30, 13:30
    valid_slot_times = [dt_time(h, 30) for h in (8, 9, 10, 11, 13)]
    naive_time = interview_dt.replace(tzinfo=None).time()
    if naive_time not in valid_slot_times:
        return 'يجب اختيار ساعة صحيحة (08:30 — 12:30 أو 13:30 — 14:30).'

    # Date range (interview window or registration window)
    if program.interview_start and program.interview_end:
        start, end = program.interview_start, program.interview_end
        label = "فترة المقابلات"
    else:
        start, end = program.registration_start, program.registration_end
        label = "فترة التسجيل"
    if not (start.date() <= interview_dt.date() <= end.date()):
        return f'يجب أن يكون موعد المقابلة ضمن {label} ({start.strftime("%Y-%m-%d")} → {end.strftime("%Y-%m-%d")}).'
    return None


def _get_role(user):
    if user.is_superuser:
        return 'admin'
    try:
        return user.profile.role
    except Exception:
        return None


# ── Programs ──────────────────────────────────────────────────────────────────

class ProgramViewSet(viewsets.ModelViewSet):
    serializer_class = ProgramSerializer

    def get_queryset(self):
        if self.action == 'slot_availability':
            return Program.objects.all()
        user = self.request.user
        if _get_role(user) == 'admin':
            return Program.objects.all()
        return user.managed_programs.all()

    def get_permissions(self):
        if self.action in ('open', 'slot_availability'):
            return [permissions.AllowAny()]
        if self.action in ['create', 'destroy', 'update', 'partial_update', 'assign_imam']:
            return [IsAdminRole()]
        return [IsAdminOrImam()]

    @action(detail=True, methods=['post'], url_path='assign-imam')
    def assign_imam(self, request, pk=None):
        program = self.get_object()
        user_id = request.data.get('user_id')
        action_type = request.data.get('action', 'add')
        try:
            imam = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'المستخدم غير موجود.'}, status=404)
        if action_type == 'remove':
            program.imams.remove(imam)
        else:
            program.imams.add(imam)
        return Response(ProgramSerializer(program).data)

    @action(detail=True, methods=['get'])
    def students(self, request, pk=None):
        program = self.get_object()
        enrollments = program.enrollments.select_related('student').all()
        return Response(StudentEnrollmentSerializer(enrollments, many=True).data)

    @action(detail=False, methods=['get'])
    def open(self, request):
        now = timezone.now()
        programs = Program.objects.filter(is_active=True, registration_start__lte=now, registration_end__gte=now)
        return Response(ProgramSerializer(programs, many=True).data)

    @action(detail=True, methods=['get'], url_path='slot-availability', permission_classes=[permissions.AllowAny])
    def slot_availability(self, request, pk=None):
        """Return booked slot counts for a given date so the frontend can hide full slots."""
        program = self.get_object()
        date_str = request.query_params.get('date')
        if not date_str:
            return Response({'error': 'date مطلوب.'}, status=400)
        try:
            from datetime import date as dt_date
            check_date = dt_date.fromisoformat(date_str)
        except ValueError:
            return Response({'error': 'صيغة التاريخ غير صحيحة.'}, status=400)

        from students.models import StudentEnrollment as SE
        counts = {}
        for h in (8, 9, 10, 11, 13):
            cnt = SE.objects.filter(
                program=program,
                interview_date__year=check_date.year,
                interview_date__month=check_date.month,
                interview_date__day=check_date.day,
                interview_date__hour=h,
            ).count()
            counts[h] = cnt
        return Response({'max': program.max_interviews_per_day, 'counts': counts})


# ── Users (imams / admins) ────────────────────────────────────────────────────

class ImamUserViewSet(viewsets.ModelViewSet):
    serializer_class = ImamUserSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        return User.objects.filter(profile__role='imam').select_related('profile')


class AdminUserViewSet(viewsets.ViewSet):
    permission_classes = [IsAdminRole]

    def list(self, request):
        admins = User.objects.filter(is_superuser=True).values('id', 'username', 'first_name', 'last_name', 'email', 'is_active')
        return Response(list(admins))

    def create(self, request):
        username = request.data.get('username', '').strip()
        password = request.data.get('password', '').strip()
        first_name = request.data.get('first_name', '').strip()
        last_name = request.data.get('last_name', '').strip()
        email = request.data.get('email', '').strip()
        if not username or not password:
            return Response({'error': 'اسم المستخدم وكلمة المرور مطلوبان.'}, status=400)
        if User.objects.filter(username=username).exists():
            return Response({'error': 'اسم المستخدم مستخدم مسبقاً.'}, status=400)
        user = User.objects.create_superuser(
            username=username, password=password,
            email=email, first_name=first_name, last_name=last_name,
        )
        return Response({'id': user.id, 'username': user.username, 'email': user.email}, status=201)

    def destroy(self, request, pk=None):
        try:
            user = User.objects.get(id=pk, is_superuser=True)
        except User.DoesNotExist:
            return Response({'error': 'المدير غير موجود.'}, status=404)
        if user == request.user:
            return Response({'error': 'لا يمكنك حذف حسابك الخاص.'}, status=400)
        user.delete()
        return Response(status=204)

    def partial_update(self, request, pk=None):
        try:
            user = User.objects.get(id=pk, is_superuser=True)
        except User.DoesNotExist:
            return Response({'error': 'المدير غير موجود.'}, status=404)
        data = request.data
        if 'first_name' in data: user.first_name = data['first_name']
        if 'last_name' in data: user.last_name = data['last_name']
        if 'email' in data: user.email = data['email']
        if 'password' in data and data['password']:
            user.set_password(data['password'])
        user.save()
        return Response({'id': user.id, 'username': user.username})


# ── Students / Enrollments (admin + imam) ────────────────────────────────────
# The StudentViewSet now operates on StudentEnrollment objects.
# Each enrollment record carries the student's personal info (flattened via serializer)
# plus the enrollment-specific fields (status, interview_date, candidate_code, etc.)

class StudentViewSet(viewsets.ModelViewSet):
    serializer_class = StudentEnrollmentSerializer

    def get_permissions(self):
        if self.action in ['register', 'check_email', 'check_status']:
            return [permissions.AllowAny()]
        if self.action in ['destroy', 'update', 'partial_update', 'reset_password']:
            return [IsAdminRole()]
        return [IsAdminOrImam()]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return StudentEnrollment.objects.none()

        qs = StudentEnrollment.objects.select_related('student', 'program')

        if _get_role(user) == 'imam':
            qs = qs.filter(program__in=user.managed_programs.all())

        program_id = self.request.query_params.get('program_id')
        if program_id:
            qs = qs.filter(program_id=program_id)

        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)

        return qs.order_by('student__created_at')

    # ── Registration (public) ───────────────────────────────────────────────

    @action(detail=False, methods=['post'])
    def register(self, request):
        serializer = StudentRegistrationSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        email = data['email']
        program_id = data.get('program_id')
        raw_password = data.get('password', '')
        interview_dt = data.get('interview_date')

        program = None
        if program_id:
            try:
                program = Program.objects.get(id=program_id)
            except Program.DoesNotExist:
                return Response({'error': 'البرنامج غير موجود.'}, status=400)

            if not program.is_registration_open():
                return Response({'error': 'التسجيل في هذا البرنامج مغلق حاليًا.'}, status=400)

            if interview_dt:
                err = _validate_interview_date(interview_dt, program)
                if err:
                    return Response({'error': err}, status=400)
                from students.models import StudentEnrollment as SE
                slot_count = SE.objects.filter(
                    program=program,
                    interview_date__year=interview_dt.year,
                    interview_date__month=interview_dt.month,
                    interview_date__day=interview_dt.day,
                    interview_date__hour=interview_dt.hour,
                ).count()
                if slot_count >= program.max_interviews_per_day:
                    return Response(
                        {'error': f'هذه الساعة ممتلئة ({program.max_interviews_per_day} مقابلة/ساعة). يرجى اختيار ساعة أخرى.'},
                        status=400,
                    )

        # Block re-registration for existing verified accounts or accounts with enrollments
        existing_student = Student.objects.filter(email=email).first()
        if existing_student:
            has_enrollments = StudentEnrollment.objects.filter(student=existing_student).exists()
            if existing_student.email_verified or has_enrollments:
                return Response(
                    {'error': 'هذا البريد الإلكتروني مسجّل مسبقاً. يرجى تسجيل الدخول من فضاء الطالب لإدارة تسجيلاتك.', 'redirect_login': True},
                    status=400,
                )
            # Ghost record (unverified, no enrollments) — delete and allow re-registration
            existing_student.delete()

        student = Student(email=email)
        for field, value in data.items():
            if field in ('password', 'program_id', 'interview_date'):
                continue
            setattr(student, field, value)

        student.email_verified = False
        if raw_password:
            student.set_password(raw_password)
        student.save()

        # Check if enrollment already exists for this program
        if program:
            existing = StudentEnrollment.objects.filter(student=student, program=program).first()
            if existing:
                return Response({'error': 'أنت مسجّل بالفعل في هذا البرنامج.'}, status=400)

            # Check capacity
            registered = program.registered_count()
            if registered >= program.max_registrations:
                waiting = program.waiting_count()
                if waiting >= program.max_waiting_list:
                    return Response(
                        {'error': 'عذراً، اكتملت القائمة الكاملة. يرجى المتابعة لاحقًا.'},
                        status=400,
                    )
                enrollment = StudentEnrollment.objects.create(
                    student=student, program=program,
                    status='waiting',
                    interview_date=interview_dt,
                )
                student.email_verified = True
                student.save()
                return Response({
                    'message': 'تم تسجيلكم في قائمة الانتظار.',
                    'email': student.email,
                    'waiting': True,
                }, status=status.HTTP_201_CREATED)

            enrollment = StudentEnrollment.objects.create(
                student=student, program=program,
                status='pending',
                interview_date=interview_dt,
            )

        # Send verification email
        payload = {
            'email': student.email,
            'student_id': str(student.id),
            'exp': datetime.now(tz=dt_timezone.utc) + timedelta(minutes=15),
            'iat': datetime.now(tz=dt_timezone.utc),
        }
        token = jwt.encode(payload, settings.SECRET_KEY, algorithm='HS256')
        verification_link = f"{FRONTEND_BASE_URL}/verify-email?token={token}"
        send_verification_email.delay(str(student.id), verification_link)

        return Response({
            'message': 'تم استلام طلب التسجيل. يرجى مراجعة بريدكم الإلكتروني.',
            'email': student.email,
            'waiting': False,
        }, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'], url_path='check-email')
    def check_email(self, request):
        email = request.data.get('email')
        if not email:
            return Response({'error': 'البريد الإلكتروني مطلوب.'}, status=400)
        student = Student.objects.filter(email=email).first()
        taken = student is not None and (student.email_verified or StudentEnrollment.objects.filter(student=student).exists())
        return Response({'available': not taken, 'message': 'البريد الإلكتروني مسجّل مسبقاً.' if taken else ''})

    @action(detail=False, methods=['post'], url_path='check-status')
    def check_status(self, request):
        email = request.data.get('email')
        candidate_code = request.data.get('candidate_code')
        if not email and not candidate_code:
            return Response({'error': 'يرجى إدخال البريد الإلكتروني أو رقم المترشح.'}, status=400)
        try:
            if candidate_code:
                enrollment = StudentEnrollment.objects.select_related('student', 'program').get(
                    candidate_code=candidate_code
                )
            else:
                student = Student.objects.get(email=email, email_verified=True)
                enrollment = student.enrollments.select_related('program').first()
                if not enrollment:
                    return Response({'error': 'لا يوجد تسجيل مطابق.'}, status=404)
        except (StudentEnrollment.DoesNotExist, Student.DoesNotExist):
            return Response({'error': 'لا يوجد تسجيل مطابق.'}, status=404)

        data = EnrollmentPublicSerializer(enrollment).data
        if enrollment.status in ('verified', 'review', 'interview', 'accepted') and enrollment.candidate_code:
            safe_name = "".join([c for c in enrollment.student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
            filename = f"{safe_name} - {enrollment.candidate_code}.pdf"
            from urllib.parse import quote
            data['pdf_url'] = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"
        return Response(data)

    # ── Interview date (admin/imam) ─────────────────────────────────────────

    @action(detail=True, methods=['patch'], url_path='set-interview')
    def set_interview(self, request, pk=None):
        enrollment = self.get_object()
        date_str = request.data.get('interview_date')
        if not date_str:
            return Response({'error': 'يرجى تحديد تاريخ المقابلة.'}, status=400)

        try:
            interview_dt = datetime.fromisoformat(date_str.replace('Z', '+00:00'))
            if interview_dt.tzinfo is None:
                interview_dt = timezone.make_aware(interview_dt)
        except ValueError:
            return Response({'error': 'صيغة التاريخ غير صحيحة.'}, status=400)

        prog = enrollment.program
        # Count OTHER enrollments in the same hour slot (exclude current enrollment)
        from students.models import StudentEnrollment as SE
        count = SE.objects.filter(
            program=prog,
            interview_date__year=interview_dt.year,
            interview_date__month=interview_dt.month,
            interview_date__day=interview_dt.day,
            interview_date__hour=interview_dt.hour,
        ).exclude(pk=enrollment.pk).count()
        if count >= prog.max_interviews_per_day:
            return Response(
                {'error': f'هذه الساعة ممتلئة (الحد الأقصى {prog.max_interviews_per_day} مقابلة/ساعة). يرجى اختيار ساعة أخرى.'},
                status=400,
            )

        err = _validate_interview_date(interview_dt, prog)
        if err:
            return Response({'error': err}, status=400)

        enrollment.interview_date = interview_dt
        enrollment.status = 'interview'
        enrollment.save()

        from .tasks import send_interview_notification
        send_interview_notification.delay(str(enrollment.student_id), enrollment.id)

        return Response(StudentEnrollmentSerializer(enrollment).data)

    # ── Status change (admin/imam) ──────────────────────────────────────────

    @action(detail=True, methods=['patch'])
    def approve(self, request, pk=None):
        enrollment = self.get_object()
        new_status = request.data.get('status')
        notes = request.data.get('notes', None)
        rejection_reason = request.data.get('rejection_reason', '')

        allowed = ['review', 'interview', 'accepted', 'rejected', 'waiting', 'absent',
                   'pending', 'verified']
        if new_status and new_status not in allowed:
            return Response({'error': 'الحالة غير صالحة.'}, status=400)

        user = request.user
        if _get_role(user) == 'imam':
            if enrollment.program not in user.managed_programs.all():
                return Response({'error': 'ليس لديك صلاحية لإدارة هذا الطالب.'}, status=403)

        if new_status:
            enrollment.status = new_status
        if notes is not None:
            enrollment.notes = notes
        if new_status == 'rejected' and rejection_reason:
            enrollment.rejection_reason = rejection_reason
        elif new_status == 'accepted':
            enrollment.rejection_reason = ''
        # Reset notification flag when result changes
        if new_status in ('accepted', 'rejected'):
            enrollment.result_notified = False
        enrollment.save()
        return Response(StudentEnrollmentSerializer(enrollment).data)

    # ── Bulk operations ─────────────────────────────────────────────────────

    @action(detail=False, methods=['post'], url_path='bulk-status')
    def bulk_status(self, request):
        ids = request.data.get('ids', [])
        new_status = request.data.get('status', '')
        allowed = ['review', 'interview', 'accepted', 'rejected', 'waiting', 'verified', 'pending']
        if not ids or new_status not in allowed:
            return Response({'error': 'بيانات غير صحيحة.'}, status=400)
        updated = StudentEnrollment.objects.filter(id__in=ids).update(status=new_status)
        return Response({'updated': updated})

    @action(detail=False, methods=['post'], url_path='bulk-notify')
    def bulk_notify(self, request):
        ids = request.data.get('ids', [])
        if not ids:
            return Response({'error': 'يرجى تحديد طلاب.'}, status=400)
        from .tasks import send_confirmation_email
        from celery import chain
        queued = 0
        enrollments = StudentEnrollment.objects.filter(
            id__in=ids, status__in=['accepted', 'rejected']
        ).select_related('student')
        from .tasks import send_rejection_email
        for enrollment in enrollments:
            enrollment.result_notified = True
            enrollment.save(update_fields=['result_notified'])
            if enrollment.status == 'accepted':
                chain(
                    generate_student_pdf.s(str(enrollment.student_id), enrollment.id),
                    send_confirmation_email.s(str(enrollment.student_id), enrollment.id),
                ).delay()
                queued += 1
            elif enrollment.status == 'rejected':
                send_rejection_email.delay(str(enrollment.student_id), enrollment.id)
                queued += 1
        return Response({'queued': queued, 'notified': enrollments.count()})

    @action(detail=True, methods=['post'], url_path='promote-from-waiting')
    def promote_from_waiting(self, request, pk=None):
        enrollment = self.get_object()
        if enrollment.status != 'waiting':
            return Response({'error': 'الطالب ليس في قائمة الانتظار.'}, status=400)
        enrollment.status = 'verified'
        enrollment.save()
        return Response(StudentEnrollmentSerializer(enrollment).data)

    @action(detail=True, methods=['patch'], url_path='reset-password')
    def reset_password(self, request, pk=None):
        enrollment = self.get_object()
        new_pwd = request.data.get('password', '')
        if len(new_pwd) < 6:
            return Response({'error': 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.'}, status=400)
        enrollment.student.set_password(new_pwd)
        enrollment.student.save()
        return Response({'message': 'تم تغيير كلمة المرور.'})

    @action(detail=False, methods=['post'], url_path='resend-verification')
    def resend_verification(self, request):
        ids = request.data.get('ids', [])
        if not ids:
            return Response({'error': 'يرجى تحديد طلاب.'}, status=400)

        enrollments = StudentEnrollment.objects.filter(
            id__in=ids, student__email_verified=False
        ).select_related('student')

        sent = 0
        for enrollment in enrollments:
            student = enrollment.student
            payload = {
                'email': student.email,
                'student_id': str(student.id),
                'exp': datetime.now(tz=dt_timezone.utc) + timedelta(hours=24),
                'iat': datetime.now(tz=dt_timezone.utc),
            }
            token = jwt.encode(payload, settings.SECRET_KEY, algorithm='HS256')
            verification_link = f"{FRONTEND_BASE_URL}/verify-email?token={token}"
            send_verification_email.delay(str(student.id), verification_link)
            sent += 1

        return Response({'sent': sent})

    @action(detail=False, methods=['get'])
    def stats(self, request):
        user = request.user
        if _get_role(user) == 'admin':
            qs = StudentEnrollment.objects
            programs_qs = Program.objects.all()
        else:
            programs_qs = user.managed_programs.all()
            qs = StudentEnrollment.objects.filter(program__in=programs_qs)

        SUBSCRIBED_STATUSES = ('pending', 'verified', 'review', 'interview', 'accepted', 'absent')

        programs_data = []
        for p in programs_qs:
            subscribed = StudentEnrollment.objects.filter(program=p, status__in=SUBSCRIBED_STATUSES).count()
            remaining = max(0, p.max_registrations - subscribed)
            fill_pct = round((subscribed / p.max_registrations) * 100) if p.max_registrations else 0
            programs_data.append({
                'name': p.name,
                'max': p.max_registrations,
                'subscribed': subscribed,
                'remaining': remaining,
                'fill_pct': fill_pct,
            })

        return Response({
            'total': qs.count(),
            'verified': qs.filter(student__email_verified=True).count(),
            'accepted': qs.filter(status='accepted').count(),
            'pending': qs.filter(status='review').count(),
            'waiting': qs.filter(status='waiting').count(),
            'programs': programs_data,
        })


# ── Email verification (public) ───────────────────────────────────────────────

class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        token = request.query_params.get('token')
        if not token:
            return Response({'error': 'الرمز مفقود.'}, status=400)
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return Response({'error': 'انتهت صلاحية رابط التفعيل.'}, status=400)
        except jwt.InvalidTokenError:
            return Response({'error': 'الرابط غير صالح.'}, status=400)

        try:
            student = Student.objects.get(id=payload['student_id'], email=payload['email'])
        except Student.DoesNotExist:
            return Response({'error': 'الطالب غير موجود.'}, status=400)

        student.email_verified = True
        student.save()

        # Update all pending enrollments to 'verified' and generate codes
        for enrollment in student.enrollments.filter(status='pending'):
            enrollment.status = 'verified'
            enrollment.save()  # triggers candidate_code generation in model.save()

        return Response({'message': 'تم تفعيل البريد الإلكتروني بنجاح.'})


# ── Student Panel (self-service) ──────────────────────────────────────────────

def _get_student_from_token(request):
    auth = request.META.get('HTTP_AUTHORIZATION', '')
    if not auth.startswith('Student '):
        return None
    token = auth.split(' ', 1)[1]
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
        if payload.get('role') != 'student':
            return None
        return Student.objects.get(id=payload['student_id'])
    except Exception:
        return None


class StudentLoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip()
        password = request.data.get('password', '')
        if not email or not password:
            return Response({'error': 'البريد الإلكتروني وكلمة المرور مطلوبان.'}, status=400)

        try:
            student = Student.objects.get(email=email)
        except Student.DoesNotExist:
            return Response({'error': 'البريد الإلكتروني غير مسجّل.'}, status=400)

        if not student.password:
            return Response({'error': 'كلمة المرور غير محددة. يرجى التواصل مع الإدارة.'}, status=400)

        if not student.check_password(password):
            return Response({'error': 'كلمة المرور غير صحيحة.'}, status=400)

        token = jwt.encode({
            'student_id': str(student.id),
            'email': student.email,
            'role': 'student',
            'exp': datetime.now(tz=dt_timezone.utc) + timedelta(days=7),
        }, settings.SECRET_KEY, algorithm='HS256')

        # Return first enrollment info for the login response
        enrollment = student.enrollments.select_related('program').first()
        return Response({
            'token': token,
            'student': {
                'id': str(student.id),
                'full_name': student.full_name,
                'email': student.email,
                'status': enrollment.status if enrollment else 'pending',
                'candidate_code': enrollment.candidate_code if enrollment else None,
                'program_name': enrollment.program.name if enrollment else None,
            },
        })


class StudentMeView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        student = _get_student_from_token(request)
        if not student:
            return Response({'error': 'غير مصرح.'}, status=401)

        data = StudentSelfSerializer(student).data

        # Add pdf_url per enrollment where applicable
        enrollments = data.get('enrollments', [])
        for i, enrollment in enumerate(enrollments):
            if enrollment.get('status') in ('verified', 'review', 'interview', 'accepted') and enrollment.get('candidate_code'):
                safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
                filename = f"{safe_name} - {enrollment['candidate_code']}.pdf"
                from urllib.parse import quote
                enrollments[i]['pdf_url'] = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"

        return Response(data)

    def patch(self, request):
        """Update interview date for a specific enrollment."""
        student = _get_student_from_token(request)
        if not student:
            return Response({'error': 'غير مصرح.'}, status=401)

        enrollment_id = request.data.get('enrollment_id')
        date_str = request.data.get('interview_date')

        if not enrollment_id or not date_str:
            return Response({'error': 'enrollment_id و interview_date مطلوبان.'}, status=400)

        try:
            enrollment = student.enrollments.select_related('program').get(id=enrollment_id)
        except StudentEnrollment.DoesNotExist:
            return Response({'error': 'التسجيل غير موجود.'}, status=404)

        if enrollment.status not in ('review',):
            return Response({'error': 'لا يمكن تحديد موعد مقابلة في وضعك الحالي.'}, status=400)

        try:
            interview_dt = datetime.fromisoformat(date_str.replace('Z', '+00:00'))
            if interview_dt.tzinfo is None:
                interview_dt = timezone.make_aware(interview_dt)
        except ValueError:
            return Response({'error': 'صيغة التاريخ غير صحيحة.'}, status=400)

        prog = enrollment.program
        err = _validate_interview_date(interview_dt, prog)
        if err:
            return Response({'error': err}, status=400)
        from students.models import StudentEnrollment as SE
        count = SE.objects.filter(
            program=prog,
            interview_date__year=interview_dt.year,
            interview_date__month=interview_dt.month,
            interview_date__day=interview_dt.day,
            interview_date__hour=interview_dt.hour,
        ).exclude(pk=enrollment.pk).count()
        if count >= prog.max_interviews_per_day:
            return Response(
                {'error': f'هذه الساعة ممتلئة ({prog.max_interviews_per_day} مقابلة/ساعة). يرجى اختيار ساعة أخرى.'},
                status=400,
            )

        enrollment.interview_date = interview_dt
        enrollment.status = 'interview'
        enrollment.save()

        from .tasks import send_interview_notification
        send_interview_notification.delay(str(student.id), enrollment.id)

        return Response(EnrollmentSelfSerializer(enrollment).data)

    def put(self, request):
        """Enroll student in a new program."""
        student = _get_student_from_token(request)
        if not student:
            return Response({'error': 'غير مصرح.'}, status=401)

        program_id = request.data.get('program_id')
        interview_date_str = request.data.get('interview_date')
        if not program_id:
            return Response({'error': 'يرجى تحديد برنامج.'}, status=400)

        try:
            program = Program.objects.get(id=program_id)
        except Program.DoesNotExist:
            return Response({'error': 'البرنامج غير موجود.'}, status=400)

        if not program.is_registration_open():
            return Response({'error': 'التسجيل في هذا البرنامج مغلق حاليًا.'}, status=400)

        if StudentEnrollment.objects.filter(student=student, program=program).exists():
            return Response({'error': 'أنت مسجّل بالفعل في هذا البرنامج.'}, status=400)

        interview_dt = None
        if interview_date_str:
            try:
                interview_dt = datetime.fromisoformat(interview_date_str.replace('Z', '+00:00'))
                if interview_dt.tzinfo is None:
                    interview_dt = timezone.make_aware(interview_dt)
            except ValueError:
                return Response({'error': 'صيغة التاريخ غير صحيحة.'}, status=400)
            err = _validate_interview_date(interview_dt, program)
            if err:
                return Response({'error': err}, status=400)
            # Check slot capacity
            from students.models import StudentEnrollment as SE
            slot_count = SE.objects.filter(
                program=program,
                interview_date__year=interview_dt.year,
                interview_date__month=interview_dt.month,
                interview_date__day=interview_dt.day,
                interview_date__hour=interview_dt.hour,
            ).count()
            if slot_count >= program.max_interviews_per_day:
                return Response(
                    {'error': f'هذه الساعة ممتلئة ({program.max_interviews_per_day} مقابلة/ساعة). يرجى اختيار ساعة أخرى.'},
                    status=400,
                )

        # Check capacity
        registered = program.registered_count()
        if registered >= program.max_registrations:
            waiting = program.waiting_count()
            if waiting >= program.max_waiting_list:
                return Response({'error': 'البرنامج ممتلئ وقائمة الانتظار مكتملة.'}, status=400)
            enrollment = StudentEnrollment.objects.create(
                student=student, program=program, status='waiting', interview_date=interview_dt,
            )
            return Response({'enrolled': True, 'status': 'waiting', 'program_name': program.name,
                             'enrollment': EnrollmentSelfSerializer(enrollment).data})

        # Student is already logged in — email is already verified, no re-verification needed
        enrollment = StudentEnrollment.objects.create(
            student=student, program=program, status='verified', interview_date=interview_dt,
        )
        return Response({'enrolled': True, 'status': 'verified', 'program_name': program.name,
                         'enrollment': EnrollmentSelfSerializer(enrollment).data})


class StudentProgramsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        student = _get_student_from_token(request)
        if not student:
            return Response({'error': 'غير مصرح.'}, status=401)
        enrollments = student.enrollments.select_related('program').order_by('-created_at')
        return Response(EnrollmentSelfSerializer(enrollments, many=True).data)


# ── Student Password Reset ────────────────────────────────────────────────────

class StudentForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip()
        if not email:
            return Response({'error': 'البريد الإلكتروني مطلوب.'}, status=400)
        try:
            student = Student.objects.get(email=email)
        except Student.DoesNotExist:
            return Response({'message': 'إذا كان البريد مسجّلاً، ستصل إليك رسالة إعادة تعيين كلمة المرور.'})

        payload = {
            'student_id': str(student.id),
            'email': student.email,
            'purpose': 'password_reset',
            'exp': datetime.now(tz=dt_timezone.utc) + timedelta(hours=2),
            'iat': datetime.now(tz=dt_timezone.utc),
        }
        token = jwt.encode(payload, settings.SECRET_KEY, algorithm='HS256')
        reset_link = f"{FRONTEND_BASE_URL}/student/reset-password?token={token}"

        from .services.email_service import EmailService
        EmailService.send_password_reset(student, reset_link)

        return Response({'message': 'إذا كان البريد مسجّلاً، ستصل إليك رسالة إعادة تعيين كلمة المرور.'})


class StudentResetPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = request.data.get('token', '').strip()
        new_password = request.data.get('password', '').strip()

        if not token:
            return Response({'error': 'الرمز مفقود.'}, status=400)
        if len(new_password) < 6:
            return Response({'error': 'يجب أن تكون كلمة المرور 6 أحرف على الأقل.'}, status=400)

        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return Response({'error': 'انتهت صلاحية رابط إعادة التعيين. يرجى الطلب مجدداً.'}, status=400)
        except jwt.InvalidTokenError:
            return Response({'error': 'الرابط غير صالح.'}, status=400)

        if payload.get('purpose') != 'password_reset':
            return Response({'error': 'الرابط غير صالح.'}, status=400)

        try:
            student = Student.objects.get(id=payload['student_id'], email=payload['email'])
        except Student.DoesNotExist:
            return Response({'error': 'الطالب غير موجود.'}, status=400)

        student.set_password(new_password)
        student.save()
        return Response({'message': 'تم تغيير كلمة المرور بنجاح.'})


# ── SMTP Settings ──────────────────────────────────────────────────────────────

class SMTPSettingsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        config = SMTPConfig.get_active()
        if not config:
            SMTPConfig.seed_from_env()
            config = SMTPConfig.get_active()
        return Response({
            'host': config.host, 'port': config.port, 'username': config.username,
            'password': '••••••••' if config.password else '',
            'use_tls': config.use_tls, 'from_email': config.from_email,
            'updated_at': config.updated_at,
        })

    def patch(self, request):
        config = SMTPConfig.get_active()
        if not config:
            SMTPConfig.seed_from_env()
            config = SMTPConfig.get_active()
        data = request.data
        if 'host' in data: config.host = data['host']
        if 'port' in data: config.port = int(data['port'])
        if 'username' in data: config.username = data['username']
        if 'password' in data and data['password'] != '••••••••': config.password = data['password']
        if 'use_tls' in data: config.use_tls = bool(data['use_tls'])
        if 'from_email' in data: config.from_email = data['from_email']
        config.save()
        return Response({'message': 'تم حفظ الإعدادات بنجاح.'})


class SMTPTestView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request):
        to_email = request.data.get('to_email', request.user.email)
        if not to_email:
            return Response({'error': 'يرجى تحديد عنوان البريد الإلكتروني.'}, status=400)
        try:
            from django.core.mail import send_mail
            config = SMTPConfig.get_active()
            from_email = config.from_email if config else settings.DEFAULT_FROM_EMAIL
            send_mail('اختبار البريد', 'رسالة اختبار SMTP.', from_email, [to_email], fail_silently=False)
            return Response({'message': f'تم الإرسال إلى {to_email} بنجاح.'})
        except Exception as e:
            return Response({'error': f'فشل الإرسال: {str(e)}'}, status=400)


# ── Carousel & Site Settings ──────────────────────────────────────────────────
from .models import CarouselSlide, SiteSettings
from .serializers import CarouselSlideSerializer, SiteSettingsSerializer


class CarouselSlideViewSet(viewsets.ModelViewSet):
    queryset = CarouselSlide.objects.all()
    serializer_class = CarouselSlideSerializer
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        qs = CarouselSlide.objects.all()
        if self.action == 'list' and not self.request.user.is_authenticated:
            qs = qs.filter(is_active=True)
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx['request'] = self.request
        return ctx

    @action(detail=False, methods=['post'], permission_classes=[IsAdminRole])
    def reorder(self, request):
        ids = request.data.get('ids', [])
        for idx, slide_id in enumerate(ids):
            CarouselSlide.objects.filter(id=slide_id).update(order=idx)
        return Response({'message': 'تم الترتيب.'})


class SiteSettingsView(APIView):
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def get_permissions(self):
        if self.request.method == 'GET':
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get(self, request):
        settings_obj = SiteSettings.get()
        return Response(SiteSettingsSerializer(settings_obj, context={'request': request}).data)

    def patch(self, request):
        settings_obj = SiteSettings.get()
        # Delete existing video file if a new one is being uploaded
        if 'video_file' in request.FILES and settings_obj.video_file:
            settings_obj.video_file.delete(save=False)
        ser = SiteSettingsSerializer(settings_obj, data=request.data, partial=True, context={'request': request})
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(SiteSettingsSerializer(settings_obj, context={'request': request}).data)

    def delete(self, request):
        settings_obj = SiteSettings.get()
        if settings_obj.video_file:
            settings_obj.video_file.delete(save=False)
            settings_obj.video_file = None
            settings_obj.save()
        return Response({'message': 'تم حذف الفيديو.'})


class ExaminerUserViewSet(viewsets.ModelViewSet):
    serializer_class = ExaminerUserSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        return User.objects.filter(profile__role='examiner').select_related('profile')


class ExaminerStudentView(APIView):
    """Examiner portal: list students pending exam, record exam results."""
    permission_classes = [IsExaminerRole]

    def get(self, request):
        # Examiners see all enrollments with status 'interview'
        enrollments = StudentEnrollment.objects.filter(
            status='interview'
        ).select_related('student', 'program').order_by('interview_date')
        data = []
        for e in enrollments:
            data.append({
                'id': e.id,
                'full_name': e.student.full_name,
                'candidate_code': e.candidate_code,
                'program_name': e.program.name,
                'interview_date': e.interview_date,
                'quran_hizbs': e.student.quran_hizbs,
                'exam_score': e.exam_score,
                'exam_passed': e.exam_passed,
                'exam_notes': e.exam_notes,
                'exam_date': e.exam_date,
                'exam_examiner_name': (
                    e.exam_examiner.get_full_name() or e.exam_examiner.username
                ) if e.exam_examiner else None,
            })
        return Response(data)

    def patch(self, request, pk=None):
        try:
            enrollment = StudentEnrollment.objects.select_related('student').get(pk=pk)
        except StudentEnrollment.DoesNotExist:
            return Response({'error': 'التسجيل غير موجود.'}, status=404)

        score = request.data.get('exam_score')
        passed = request.data.get('exam_passed')
        notes = request.data.get('exam_notes', '')

        if score is None or passed is None:
            return Response({'error': 'exam_score و exam_passed مطلوبان.'}, status=400)

        try:
            score = int(score)
            if not (0 <= score <= 20):
                raise ValueError
        except (TypeError, ValueError):
            return Response({'error': 'النتيجة يجب أن تكون رقماً بين 0 و 20.'}, status=400)

        enrollment.exam_score = score
        enrollment.exam_passed = bool(passed)
        enrollment.exam_notes = notes
        enrollment.exam_examiner = request.user
        enrollment.exam_date = timezone.now()
        enrollment.save(update_fields=['exam_score', 'exam_passed', 'exam_notes', 'exam_examiner', 'exam_date'])

        return Response({
            'id': enrollment.id,
            'exam_score': enrollment.exam_score,
            'exam_passed': enrollment.exam_passed,
            'exam_notes': enrollment.exam_notes,
            'exam_date': enrollment.exam_date,
            'exam_examiner_name': request.user.get_full_name() or request.user.username,
        })


class AllUsersView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        result = []

        # Admins (superusers)
        for u in User.objects.filter(is_superuser=True).select_related('profile').order_by('username'):
            result.append({
                'id': str(u.id),
                'type': 'admin',
                'role_label': 'مدير النظام',
                'name': u.get_full_name() or u.username,
                'first_name': u.first_name,
                'last_name': u.last_name,
                'username': u.username,
                'email': u.email,
                'is_active': u.is_active,
            })

        # Imams / Masoul / Examiners (non-superuser staff with profile)
        for u in User.objects.filter(is_superuser=False).select_related('profile').order_by('username'):
            try:
                role = u.profile.role
                role_label = {'imam': 'إمام / مسؤول', 'admin': 'مدير', 'examiner': 'فاحص'}.get(role, role)
            except Exception:
                continue
            result.append({
                'id': str(u.id),
                'type': 'imam',
                'role_label': role_label,
                'name': u.get_full_name() or u.username,
                'first_name': u.first_name,
                'last_name': u.last_name,
                'username': u.username,
                'email': u.email,
                'phone': getattr(u, 'profile', None) and u.profile.phone or '',
                'is_active': u.is_active,
            })

        # Students
        for s in Student.objects.order_by('-created_at'):
            result.append({
                'id': str(s.id),
                'type': 'student',
                'role_label': 'طالب',
                'name': s.full_name,
                'username': '',
                'email': s.email,
                'phone': s.phone,
                'is_active': s.email_verified,
                'status': s.enrollments.first().status if s.enrollments.exists() else 'pending',
                'enrollment_code': s.enrollments.first().candidate_code if s.enrollments.exists() else '',
            })

        return Response(result)


class UserDetailView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, user_type, pk):
        data = request.data
        if user_type == 'admin':
            try:
                user = User.objects.get(id=pk, is_superuser=True)
            except User.DoesNotExist:
                return Response({'error': 'المستخدم غير موجود.'}, status=404)
            if 'first_name' in data: user.first_name = data['first_name']
            if 'last_name'  in data: user.last_name  = data['last_name']
            if 'email'      in data: user.email       = data['email']
            if data.get('password'):  user.set_password(data['password'])
            user.save()
            return Response({'success': True})

        elif user_type == 'imam':
            try:
                user = User.objects.select_related('profile').get(id=pk, is_superuser=False)
            except User.DoesNotExist:
                return Response({'error': 'المستخدم غير موجود.'}, status=404)
            if 'first_name' in data: user.first_name = data['first_name']
            if 'last_name'  in data: user.last_name  = data['last_name']
            if 'email'      in data: user.email       = data['email']
            if data.get('password'):  user.set_password(data['password'])
            user.save()
            if 'phone' in data:
                profile, _ = UserProfile.objects.get_or_create(user=user, defaults={'role': 'imam'})
                profile.phone = data['phone']
                profile.save()
            return Response({'success': True})

        elif user_type == 'student':
            try:
                student = Student.objects.get(id=pk)
            except Student.DoesNotExist:
                return Response({'error': 'الطالب غير موجود.'}, status=404)
            if 'full_name' in data: student.full_name = data['full_name']
            if 'email'     in data: student.email     = data['email']
            if 'phone'     in data: student.phone     = data['phone']
            if data.get('password'):  student.set_password(data['password'])
            student.save()
            return Response({'success': True})

        return Response({'error': 'نوع مستخدم غير معروف.'}, status=400)

    def delete(self, request, user_type, pk):
        if user_type == 'admin':
            try:
                user = User.objects.get(id=pk, is_superuser=True)
            except User.DoesNotExist:
                return Response({'error': 'المستخدم غير موجود.'}, status=404)
            if user == request.user:
                return Response({'error': 'لا يمكنك حذف حسابك الخاص.'}, status=400)
            user.delete()
            return Response(status=204)

        elif user_type == 'imam':
            try:
                user = User.objects.get(id=pk, is_superuser=False)
            except User.DoesNotExist:
                return Response({'error': 'المستخدم غير موجود.'}, status=404)
            user.delete()
            return Response(status=204)

        elif user_type == 'student':
            try:
                student = Student.objects.get(id=pk)
            except Student.DoesNotExist:
                return Response({'error': 'الطالب غير موجود.'}, status=404)
            student.delete()
            return Response(status=204)

        return Response({'error': 'نوع مستخدم غير معروف.'}, status=400)


class StudentProfileUpdateView(APIView):
    """Student edits their own profile; all changes are logged."""
    permission_classes = [permissions.AllowAny]

    def patch(self, request):
        student = _get_student_from_token(request)
        if not student:
            return Response({'error': 'غير مصرح.'}, status=401)

        serializer = StudentProfileUpdateSerializer(student, data=request.data, partial=True)
        if not serializer.is_valid():
            return Response(serializer.errors, status=400)

        changes = []
        for field in EDITABLE_PROFILE_FIELDS:
            if field in serializer.validated_data:
                old_val = getattr(student, field)
                new_val = serializer.validated_data[field]
                if str(old_val) != str(new_val):
                    changes.append({
                        'label': PROFILE_FIELD_LABELS.get(field, field),
                        'old': str(old_val) if old_val is not None else '',
                        'new': str(new_val),
                    })

        serializer.save()

        if changes:
            for enrollment in student.enrollments.all():
                StudentActivityLog.objects.create(
                    enrollment=enrollment,
                    changed_by_name=student.full_name,
                    changed_by_role='student',
                    changes=changes,
                )

        return Response({'ok': True})


class StudentActivityLogView(APIView):
    """Admin/masoul view activity log for a specific enrollment."""
    permission_classes = [IsAdminOrImam]

    def get(self, request, pk):
        try:
            enrollment = StudentEnrollment.objects.get(pk=pk)
        except StudentEnrollment.DoesNotExist:
            return Response({'error': 'التسجيل غير موجود.'}, status=404)
        logs = enrollment.activity_logs.all()
        return Response(StudentActivityLogSerializer(logs, many=True).data)
