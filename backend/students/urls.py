from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    StudentViewSet, ProgramViewSet, ImamUserViewSet,
    StudentLoginView, StudentMeView,
    StudentForgotPasswordView, StudentResetPasswordView,
    SMTPSettingsView, SMTPTestView,
)

router = DefaultRouter()
router.register(r'students', StudentViewSet)
router.register(r'programs', ProgramViewSet, basename='program')
router.register(r'users/imams', ImamUserViewSet, basename='imam-user')

urlpatterns = [
    path('', include(router.urls)),
    path('auth/student/login/', StudentLoginView.as_view(), name='student-login'),
    path('student/me/', StudentMeView.as_view(), name='student-me'),
    path('auth/student/forgot-password/', StudentForgotPasswordView.as_view(), name='student-forgot-password'),
    path('auth/student/reset-password/', StudentResetPasswordView.as_view(), name='student-reset-password'),
    path('settings/smtp/', SMTPSettingsView.as_view(), name='smtp-settings'),
    path('settings/smtp/test/', SMTPTestView.as_view(), name='smtp-test'),
]
