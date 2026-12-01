from rest_framework import serializers

MAX_MESSAGES = 12
MAX_TEXT = 1000


class MessageSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=['user', 'assistant'])
    text = serializers.CharField(trim_whitespace=True, allow_blank=False)

    def validate_text(self, value):
        return value[:MAX_TEXT]


class LocationSerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-90, max_value=90)
    lng = serializers.FloatField(min_value=-180, max_value=180)


class PageSerializer(serializers.Serializer):
    pathname = serializers.CharField(max_length=200, required=False, allow_blank=True)
    parking_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)


class MatchPrefsSerializer(serializers.Serializer):
    destination = serializers.CharField(max_length=120, required=False, allow_blank=True, allow_null=True)
    max_price = serializers.FloatField(required=False, allow_null=True, min_value=0, max_value=1000000)
    max_distance = serializers.FloatField(required=False, allow_null=True, min_value=0, max_value=100)
    needs = serializers.ListField(child=serializers.CharField(max_length=40), required=False, max_length=10)


class MatchCandidateSerializer(serializers.Serializer):
    parking_id = serializers.IntegerField(min_value=1)
    match_score = serializers.IntegerField(required=False, min_value=0, max_value=100)
    distance_km = serializers.FloatField(required=False, allow_null=True)


class MatchReasonsRequestSerializer(serializers.Serializer):
    prefs = MatchPrefsSerializer()
    candidates = MatchCandidateSerializer(many=True, allow_empty=False, max_length=6)
    lang = serializers.ChoiceField(choices=['es', 'en'], required=False, default='es')


class ChatRequestSerializer(serializers.Serializer):
    messages = MessageSerializer(many=True, allow_empty=False)
    location = LocationSerializer(required=False, allow_null=True)
    page = PageSerializer(required=False, allow_null=True)
    lang = serializers.ChoiceField(choices=['es', 'en'], required=False, default='es')

    def validate_messages(self, value):
        value = value[-MAX_MESSAGES:]
        if value[-1]['role'] != 'user':
            raise serializers.ValidationError('El último mensaje tiene que ser del usuario.')
        return value
