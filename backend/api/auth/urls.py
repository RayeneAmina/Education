from django.urls import path
from .views import VerifyEmailTokenView

urlpatterns = [
    path('verify-email', VerifyEmailTokenView.as_view(), name='verify-email'),
]
