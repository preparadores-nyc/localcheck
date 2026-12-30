import 'dart:convert';
import 'package:http/http.dart' as http;

const String kApiBase = String.fromEnvironment(
  'LOCALCHECK_API_URL',
  defaultValue: 'https://localcheck-production.up.railway.app',
);

const String kGoogleWebClientId =
    '3357726680-6he2hok3m45vlfm7g8jqju2haei721ss.apps.googleusercontent.com';

class LocalCheckApi {
  String? authToken;

  Map<String, String> headers({bool jsonBody = false}) {
    final h = <String, String>{};
    if (jsonBody) h['Content-Type'] = 'application/json';
    if (authToken != null && authToken!.isNotEmpty) {
      h['Authorization'] = 'Bearer $authToken';
    }
    return h;
  }

  Future<Map<String, dynamic>> _get(String path) async {
    final res = await http
        .get(Uri.parse('$kApiBase$path'), headers: headers())
        .timeout(const Duration(seconds: 15));
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> _post(String path, Map<String, dynamic> body) async {
    final res = await http
        .post(
          Uri.parse('$kApiBase$path'),
          headers: headers(jsonBody: true),
          body: jsonEncode(body),
        )
        .timeout(const Duration(seconds: 25));
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> fetchBootstrap() => _get('/api/bootstrap');
  Future<Map<String, dynamic>> fetchAuthConfig() => _get('/api/auth/config');
  Future<Map<String, dynamic>> fetchMe() => _get('/api/auth/me');

  Future<Map<String, dynamic>> loginEmail(String email, String password) =>
      _post('/api/auth/login', {'email': email, 'password': password});

  Future<Map<String, dynamic>> registerEmail(String name, String email, String password) =>
      _post('/api/auth/register', {'name': name, 'email': email, 'password': password});

  Future<Map<String, dynamic>> loginGoogle({String? idToken, String? accessToken}) =>
      _post('/api/auth/google', {'idToken': idToken, 'accessToken': accessToken});

  Future<Map<String, dynamic>> loginApple({
    required String identityToken,
    String? email,
    String? givenName,
    String? familyName,
  }) =>
      _post('/api/auth/apple', {
        'identityToken': identityToken,
        'email': email,
        'givenName': givenName,
        'familyName': familyName,
      });

  Future<Map<String, dynamic>> deleteAccount() => _post('/api/auth/delete-account', {});

  Future<Map<String, dynamic>> evaluateAddress(Map<String, dynamic> payload) =>
      _post('/api/evaluations', payload);

  Future<Map<String, dynamic>> parseDocumentAutofill(Map<String, dynamic> payload) =>
      _post('/api/autofill/parse-document', payload);

  Future<Map<String, dynamic>> fetchAccountWorkspace() => _get('/api/account/workspace');

  Future<Map<String, dynamic>> saveAccountWorkspace(Map<String, dynamic> payload) =>
      _post('/api/account/workspace/save', payload);

  Future<Map<String, dynamic>> evaluatePatentAdvisor(Map<String, dynamic> payload) =>
      _post('/api/patent-advisor/evaluate', payload);

  Future<Map<String, dynamic>> auditPatentDocument(Map<String, dynamic> payload) =>
      _post('/api/patent-folder/audit-document', payload);

  Future<Map<String, dynamic>> createServiceOrder(Map<String, dynamic> payload) =>
      _post('/api/services/orders', payload);

  Future<Map<String, dynamic>> fetchMyReports({String? email, String? code}) {
    final params = <String, String>{};
    if (email != null && email.trim().isNotEmpty) params['email'] = email.trim();
    if (code != null && code.trim().isNotEmpty) params['code'] = code.trim();
    final qs = params.isEmpty ? '' : '?${Uri(queryParameters: params).query}';
    return _get('/api/orders/my-reports$qs');
  }

  Future<Map<String, dynamic>> generateEmprendeProposal(Map<String, dynamic> payload) =>
      _post('/api/emprende/proposal', payload);

  Future<Map<String, dynamic>> compareLocations(Map<String, dynamic> payload) =>
      _post('/api/comparisons', payload);

  Future<Map<String, dynamic>> fetchAdminOperations() => _get('/api/admin/operations');

  Future<Map<String, dynamic>> adminConfirmPayment(String orderId) =>
      _post('/api/orders/$orderId/confirm-payment', {'sendToPublicEntities': false});

  Future<Map<String, dynamic>> adminPublishReport(String orderId, Map<String, dynamic> payload) =>
      _post('/api/admin/orders/$orderId/publish-report', payload);

  Future<Map<String, dynamic>> fetchNotifications({String? email}) {
    final qs = (email != null && email.trim().isNotEmpty)
        ? '?email=${Uri.encodeQueryComponent(email.trim())}'
        : '';
    return _get('/api/notifications$qs');
  }

  Future<Map<String, dynamic>> markNotificationRead(String notifId, {String? email}) =>
      _post('/api/notifications/$notifId/read', {'email': email ?? ''});

  Future<Map<String, dynamic>> markAllNotificationsRead({String? email}) =>
      _post('/api/notifications/read-all', {'email': email ?? ''});

  Future<Map<String, dynamic>> fetchAdminNotifications() => _get('/api/admin/notifications');

  Future<Map<String, dynamic>> sendAdminNotification(Map<String, dynamic> payload) =>
      _post('/api/admin/notifications/send', payload);

  String buildFileUrl(String relativePath, {bool download = false}) {
    final base = relativePath.startsWith('http') ? relativePath : '$kApiBase$relativePath';
    return download ? '$base?download=1' : base;
  }
}
