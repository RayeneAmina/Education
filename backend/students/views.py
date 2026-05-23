from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.contrib.auth.models import User
from django.utils import timezone
from django.conf import settings
from .models import Student, Program, UserProfile, SMTPConfig
from .serializers import (
    StudentRegistrationSerializer, StudentPublicSerializer, StudentAdminSerializer,
    ProgramSerializer, ImamUserSerializer, StudentSelfSerializer,
)
from .permissions import IsAdminRole, IsImamRole, IsAdminOrImam, IsStudentAuthenticated
from .tasks import send_verification_email, generate_student_pdf
from datetime import datetime, timedelta, timezone as dt_timezone
import jwt

FRONTEND_BASE_URL = getattr(settings, 'FRONTEND_BASE_URL', 'https://elyawmelwahed.hsntech.org')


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
        user = self.request.user
        if _get_role(user) == 'admin':
            return Program.objects.all()
        return user.managed_programs.all()

    def get_permissions(self):
        if self.action == 'open':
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
        return Response({'message': 'تم التحديث.'})

    @action(detail=True, methods=['get'])
    def students(self, request, pk=None):
        program = self.get_object()
        qs = program.students.all().order_by('created_at')
        status_filter = request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        serializer = StudentAdminSerializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def open(self, request):
        """Public: list open programs for the registration form."""
        qs = Program.objects.filter(is_active=True)
        now = timezone.now()
        qs = qs.filter(registration_start__lte=now, registration_end__gte=now)
        return Response(ProgramSerializer(qs, many=True).data)


# ── User Management (admin only) ──────────────────────────────────────────────

class ImamUserViewSet(viewsets.ModelViewSet):
    serializer_class = ImamUserSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        return User.objects.filter(profile__role='imam').select_related('profile')


# ── Students ──────────────────────────────────────────────────────────────────

class StudentViewSet(viewsets.ModelViewSet):
    queryset = Student.objects.all().select_related('program').order_by('created_at')

    def get_serializer_class(self):
        if self.action == 'register':
            return StudentRegistrationSerializer
        if self.request.user.is_authenticated:
            return StudentAdminSerializer
        return StudentPublicSerializer

    def get_permissions(self):
        if self.action in ['register', 'check_email', 'check_status']:
            return [permissions.AllowAny()]
        if self.action in ['destroy', 'update', 'partial_update', 'reset_password']:
            return [IsAdminRole()]
        return [IsAdminOrImam()]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Student.objects.none()
        if _get_role(user) == 'admin':
            return Student.objects.all().select_related('program').order_by('created_at')
        # Imam: only students in their programs
        return Student.objects.filter(
            program__in=user.managed_programs.all()
        ).select_related('program').order_by('created_at')

    @action(detail=False, methods=['post'])
    def register(self, request):
        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        email = data['email']
        program_id = data.get('program_id')
        raw_password = data.get('password', '')
        interview_dt = data.get('interview_date')

        # Validate program
        program = None
        if program_id:
            try:
                program = Program.objects.get(id=program_id)
            except Program.DoesNotExist:
                return Response({'error': 'البرنامج غير موجود.'}, status=400)

            if not program.is_registration_open():
                return Response({'error': 'التسجيل في هذا البرنامج مغلق حاليًا.'}, status=400)

            # Validate interview date within program interval
            if interview_dt:
                if not (program.registration_start <= interview_dt <= program.registration_end):
                    start = program.registration_start.strftime('%Y-%m-%d')
                    end = program.registration_end.strftime('%Y-%m-%d')
                    return Response(
                        {'error': f'يجب أن يكون موعد المقابلة ضمن فترة البرنامج ({start} → {end}).'},
                        status=400
                    )

        # Upsert student
        student = Student.objects.filter(email=email).first()
        if not student:
            student = Student(email=email)
        else:
            Student.objects.filter(email=email).exclude(id=student.id).delete()

        for field, value in data.items():
            if field in ('password', 'program_id', 'interview_date'):
                continue
            setattr(student, field, value)

        student.program = program
        student.email_verified = False
        student.status = 'pending'
        student.candidate_code = None
        if interview_dt:
            student.interview_date = interview_dt
        if raw_password:
            student.set_password(raw_password)
        student.save()

        # Check capacity AFTER save to assign waiting list
        if program:
            registered = program.registered_count()
            if registered > program.max_registrations:
                waiting = program.waiting_count()
                if waiting >= program.max_waiting_list:
                    student.delete()
                    return Response(
                        {'error': 'عذراً، اكتملت القائمة الكاملة (التسجيلات + الانتظار). يرجى المتابعة لاحقًا.'},
                        status=400
                    )
                student.status = 'waiting'
                student.email_verified = True
                student.save()
                return Response({
                    'message': 'تم تسجيلكم في قائمة الانتظار. سيتم إعلامكم عند توفر مقعد.',
                    'email': student.email,
                    'waiting': True,
                }, status=status.HTTP_201_CREATED)

        # Send verification email
        payload = {
            'email': student.email,
            'student_id': str(student.id),
            'exp': datetime.now(tz=dt_timezone.utc) + timedelta(hours=24),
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
        exists = Student.objects.filter(email=email).exists()
        return Response({'available': not exists, 'message': 'البريد الإلكتروني مسجّل مسبقاً.' if exists else ''})

    @action(detail=False, methods=['post'], url_path='check-status')
    def check_status(self, request):
        email = request.data.get('email')
        candidate_code = request.data.get('candidate_code')
        if not email and not candidate_code:
            return Response({'error': 'يرجى إدخال البريد الإلكتروني أو رقم المترشح.'}, status=400)
        try:
            if candidate_code:
                student = Student.objects.get(candidate_code=candidate_code)
            else:
                student = Student.objects.get(email=email, email_verified=True)
        except Student.DoesNotExist:
            return Response({'error': 'لا يوجد تسجيل مطابق.'}, status=404)

        serializer = StudentPublicSerializer(student)
        data = serializer.data
        if student.status in ('verified', 'review', 'interview', 'accepted'):
            safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
            filename = f"{safe_name} - {student.candidate_code}.pdf"
            from urllib.parse import quote
            data['pdf_url'] = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"
        return Response(data)

    @action(detail=True, methods=['patch'], url_path='set-interview')
    def set_interview(self, request, pk=None):
        student = self.get_object()
        date_str = request.data.get('interview_date')
        if not date_str:
            return Response({'error': 'يرجى تحديد تاريخ المقابلة.'}, status=400)

        try:
            interview_dt = datetime.fromisoformat(date_str.replace('Z', '+00:00'))
            if interview_dt.tzinfo is None:
                from django.utils import timezone as tz
                interview_dt = tz.make_aware(interview_dt)
        except ValueError:
            return Response({'error': 'صيغة التاريخ غير صحيحة.'}, status=400)

        # Check daily limit
        if student.program:
            count = student.program.interviews_on_date(interview_dt.date())
            if student.interview_date is None or student.interview_date.date() != interview_dt.date():
                if count >= student.program.max_interviews_per_day:
                    return Response(
                        {'error': f'تم الوصول للحد الأقصى للمقابلات في هذا اليوم ({student.program.max_interviews_per_day}).'},
                        status=400
                    )

        # Validate interview date is within the program's period
        if student.program:
            prog = student.program
            if not (prog.registration_start <= interview_dt <= prog.registration_end):
                start = prog.registration_start.strftime('%Y-%m-%d')
                end = prog.registration_end.strftime('%Y-%m-%d')
                return Response(
                    {'error': f'يجب أن يكون موعد المقابلة ضمن فترة البرنامج ({start} → {end}).'},
                    status=400
                )

        student.interview_date = interview_dt
        student.status = 'interview'
        student.save()

        # Notify student by email
        from .tasks import send_interview_notification
        send_interview_notification.delay(str(student.id))

        return Response(StudentAdminSerializer(student).data)

    @action(detail=True, methods=['patch'])
    def approve(self, request, pk=None):
        student = self.get_object()
        new_status = request.data.get('status')
        notes = request.data.get('notes', '')

        allowed = ['review', 'interview', 'accepted', 'rejected', 'waiting']
        if new_status not in allowed:
            return Response({'error': 'الحالة غير صالحة.'}, status=400)

        # Imam can only manage students in their programs
        user = request.user
        if _get_role(user) == 'imam':
            if student.program not in user.managed_programs.all():
                return Response({'error': 'ليس لديك صلاحية لإدارة هذا الطالب.'}, status=403)

        student.status = new_status
        if notes:
            student.notes = notes
        student.save()
        return Response(StudentAdminSerializer(student).data)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        user = request.user
        if _get_role(user) == 'admin':
            qs = Student.objects
        else:
            qs = Student.objects.filter(program__in=user.managed_programs.all())

        return Response({
            'total': qs.count(),
            'verified': qs.filter(email_verified=True).count(),
            'accepted': qs.filter(status='accepted').count(),
            'pending': qs.filter(status='review').count(),
            'waiting': qs.filter(status='waiting').count(),
            'limit': 100,
        })


# ── Student Panel (self-service) ──────────────────────────────────────────────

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

        return Response({
            'token': token,
            'student': StudentPublicSerializer(student).data,
        })


class StudentMeView(APIView):
    permission_classes = [permissions.AllowAny]

    def _get_student(self, request):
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

    def get(self, request):
        student = self._get_student(request)
        if not student:
            return Response({'error': 'غير مصرح.'}, status=401)

        data = StudentSelfSerializer(student).data
        if student.candidate_code and student.status in ('verified', 'review', 'interview', 'accepted'):
            safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
            filename = f"{safe_name} - {student.candidate_code}.pdf"
            from urllib.parse import quote
            data['pdf_url'] = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"
        return Response(data)

    def patch(self, request):
        student = self._get_student(request)
        if not student:
            return Response({'error': 'غير مصرح.'}, status=401)

        if student.status not in ('review',):
            return Response({'error': 'لا يمكن تحديد موعد مقابلة في وضعك الحالي. يجب أن يكون ملفك قيد المراجعة.'}, status=400)

        date_str = request.data.get('interview_date')
        if not date_str:
            return Response({'error': 'يرجى تحديد تاريخ المقابلة.'}, status=400)

        try:
            interview_dt = datetime.fromisoformat(date_str.replace('Z', '+00:00'))
            if interview_dt.tzinfo is None:
                from django.utils import timezone as tz
                interview_dt = tz.make_aware(interview_dt)
        except ValueError:
            return Response({'error': 'صيغة التاريخ غير صحيحة.'}, status=400)

        if student.program:
            prog = student.program
            if not (prog.registration_start <= interview_dt <= prog.registration_end):
                start = prog.registration_start.strftime('%Y-%m-%d')
                end = prog.registration_end.strftime('%Y-%m-%d')
                return Response(
                    {'error': f'يجب أن يكون موعد المقابلة ضمن فترة البرنامج ({start} → {end}).'},
                    status=400
                )
            count = prog.interviews_on_date(interview_dt.date())
            if count >= prog.max_interviews_per_day:
                return Response(
                    {'error': f'تم الوصول للحد الأقصى للمقابلات في هذا اليوم ({prog.max_interviews_per_day}). يرجى اختيار يوم آخر.'},
                    status=400
                )

        student.interview_date = interview_dt
        student.status = 'interview'
        student.save()

        from .tasks import send_interview_notification
        send_interview_notification.delay(str(student.id))

        return Response(StudentSelfSerializer(student).data)


# ── Student Password Reset (self-service) ────────────────────────────────────

class StudentForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip()
        if not email:
            return Response({'error': 'البريد الإلكتروني مطلوب.'}, status=400)
        try:
            student = Student.objects.get(email=email)
        except Student.DoesNotExist:
            # Return success even if email not found (security)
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
            return Response({'error': 'انتهت صلاحية رابط إعادة التعيين (ساعتان). يرجى الطلب مجدداً.'}, status=400)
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
        return Response({'message': 'تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.'})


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
