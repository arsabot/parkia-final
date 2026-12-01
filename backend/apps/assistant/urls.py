from django.urls import path

from .views import AssistantChatView, AssistantSummaryView, MatchReasonsView

urlpatterns = [
    path('chat/', AssistantChatView.as_view(), name='assistant-chat'),
    path('summary/', AssistantSummaryView.as_view(), name='assistant-summary'),
    path('match-reasons/', MatchReasonsView.as_view(), name='assistant-match-reasons'),
]
