from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import MemberProfile, Role, TrainerProfile, User


@receiver(post_save, sender=User)
def ensure_role_profile(sender, instance, **kwargs):
    """Guarantee each user has the profile that matches their role."""
    if instance.role == Role.MEMBER:
        MemberProfile.objects.get_or_create(user=instance)
    elif instance.role == Role.TRAINER:
        TrainerProfile.objects.get_or_create(user=instance)
