import jwt
from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed


class StudentJWTAuthentication(BaseAuthentication):
    """Authenticates students via 'Authorization: Student <token>'."""

    def authenticate(self, request):
        auth = request.META.get('HTTP_AUTHORIZATION', '')
        if not auth.startswith('Student '):
            return None
        token = auth.split(' ', 1)[1]
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            raise AuthenticationFailed('انتهت صلاحية الجلسة.')
        except jwt.InvalidTokenError:
            raise AuthenticationFailed('رمز المصادقة غير صالح.')

        if payload.get('role') != 'student':
            return None

        from students.models import Student
        try:
            student = Student.objects.get(id=payload['student_id'])
        except Student.DoesNotExist:
            raise AuthenticationFailed('الطالب غير موجود.')

        # Attach student to request for use in views
        request.student = student
        return (None, token)

    def authenticate_header(self, request):
        return 'Student realm="api"'
