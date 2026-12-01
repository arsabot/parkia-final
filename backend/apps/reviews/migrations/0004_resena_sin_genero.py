"""Reseñas de demo: "Me fui tranquila." se asignaba a conductores de cualquier género."""
from django.db import migrations

OLD = 'Me fui tranquila.'
NEW = 'Me fui sin preocupaciones.'


def neutral_text(apps, schema_editor):
    Review = apps.get_model('reviews', 'Review')
    for review in Review.objects.filter(comment__contains=OLD):
        review.comment = review.comment.replace(OLD, NEW)
        review.save(update_fields=['comment'])


class Migration(migrations.Migration):

    dependencies = [
        ('reviews', '0003_review_unique_review_per_user_parking'),
    ]

    operations = [
        migrations.RunPython(neutral_text, migrations.RunPython.noop),
    ]
