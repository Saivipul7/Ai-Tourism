from django.contrib import admin

from .models import Business, Destination, Expense, Trip

admin.site.register(Destination)
admin.site.register(Business)
admin.site.register(Trip)
admin.site.register(Expense)
