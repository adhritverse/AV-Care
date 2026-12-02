"""Media URL routes."""
from django.urls import path
from apps.media.views import MediaConfirmView, MediaDetailView, MediaUploadSignatureView

urlpatterns = [
    path("media/upload-signature", MediaUploadSignatureView.as_view(), name="media-upload-signature"),
    path("media/confirm", MediaConfirmView.as_view(), name="media-confirm"),
    path("media/<str:media_id>", MediaDetailView.as_view(), name="media-detail"),
]
