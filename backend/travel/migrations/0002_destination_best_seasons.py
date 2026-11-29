from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("travel", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="destination",
            name="best_seasons",
            field=models.JSONField(blank=True, default=list),
        ),
    ]
