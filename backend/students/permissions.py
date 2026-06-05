from rest_framework import permissions
import jwt
from django.conf import settings


def _get_role(user):
    if user.is_superuser:
        return 'admin'
    try:
        return user.profile.role
    except Exception:
        return None


class IsAdminRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and _get_role(request.user) == 'admin'


class IsImamRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and _get_role(request.user) == 'imam'


class IsAdminOrImam(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and _get_role(request.user) in ('admin', 'imam')


class IsExaminerRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and _get_role(request.user) == 'examiner'


class IsAdminOrExaminer(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and _get_role(request.user) in ('admin', 'examiner')


class IsStudentAuthenticated(permissions.BasePermission):
    """For student-panel endpoints: expects Authorization: Student <jwt>"""
    def has_permission(self, request, view):
        return hasattr(request, 'student') and request.student is not None
