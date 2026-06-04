from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    StudentViewSet, ProgramViewSet, ImamUserViewSet, AdminUserViewSet,
    ExaminerUserViewSet, ExaminerStudentView,
    StudentLoginView, StudentMeView, StudentProgramsView,
    StudentForgotPasswordView, StudentResetPasswordView,
    SMTPSettingsView, SMTPTestView,
    CarouselSlideViewSet, SiteSettingsView,
    AllUsersView, UserDetailView,
    StudentProfileUpdateView, StudentActivityLogView,
)

router = DefaultRouter()
router.register(r'students', StudentViewSet, basename='student')
router.register(r'programs', ProgramViewSet, basename='program')
router.register(r'users/imams', ImamUserViewSet, basename='imam-user')
router.register(r'users/admins', AdminUserViewSet, basename='admin-user')
router.register(r'users/examiners', ExaminerUserViewSet, basename='examiner-user')
router.register(r'carousel', CarouselSlideViewSet, basename='carousel')

urlpatterns = [
    path('', include(router.urls)),
    path('auth/student/login/', StudentLoginView.as_view(), name='student-login'),
    path('student/me/', StudentMeView.as_view(), name='student-me'),
    path('student/programs/', StudentProgramsView.as_view(), name='student-programs'),
    path('auth/student/forgot-password/', StudentForgotPasswordView.as_view(), name='student-forgot-password'),
    path('auth/student/reset-password/', StudentResetPasswordView.as_view(), name='student-reset-password'),
    path('settings/smtp/', SMTPSettingsView.as_view(), name='smtp-settings'),
    path('settings/smtp/test/', SMTPTestView.as_view(), name='smtp-test'),
    path('settings/site/', SiteSettingsView.as_view(), name='site-settings'),
    path('settings/site/video/', SiteSettingsView.as_view(), name='site-settings-video'),
    path('examiner/students/', ExaminerStudentView.as_view(), name='examiner-students'),
    path('examiner/students/<int:pk>/exam/', ExaminerStudentView.as_view(), name='examiner-record-exam'),
    path('users/all/', AllUsersView.as_view(), name='all-users'),
    path('users/all/<str:user_type>/<str:pk>/', UserDetailView.as_view(), name='user-detail'),
    path('student/profile/', StudentProfileUpdateView.as_view(), name='student-profile-update'),
    path('students/<int:pk>/activity/', StudentActivityLogView.as_view(), name='student-activity-log'),
]
