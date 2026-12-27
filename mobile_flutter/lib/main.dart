import 'dart:convert';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';
import 'package:url_launcher/url_launcher.dart';

const String kApiBase = String.fromEnvironment(
  'LOCALCHECK_API_URL',
  defaultValue: 'https://localcheck-production.up.railway.app',
);

const String kGoogleWebClientId =
    '3357726680-6he2hok3m45vlfm7g8jqju2haei721ss.apps.googleusercontent.com';

// Pure White & Graphite Gray Palette
const Color kWhite = Color(0xFFFFFFFF);
const Color kMutedBg = Color(0xFFFAFAFA);
const Color kSecondaryBg = Color(0xFFF4F4F5);
const Color kBorder = Color(0xFFE4E4E7);
const Color kInputBorder = Color(0xFFD4D4D8);
const Color kGraphite900 = Color(0xFF18181B);
const Color kGraphite800 = Color(0xFF27272A);
const Color kGraphite600 = Color(0xFF52525B);
const Color kGraphite500 = Color(0xFF71717A);

// Refined Executive Vitality Accents (Minimalist Corporate)
const Color kCobalt = Color(0xFF2563EB);
const Color kCobaltLight = Color(0xFF3B82F6);
const Color kEmerald = Color(0xFF0D9488);
const Color kEmeraldBright = Color(0xFF10B981);
const Color kIndigo = Color(0xFF4F46E5);
const Color kAmber = Color(0xFFD97706);

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const LocalCheckApp());
}

class LocalCheckApp extends StatelessWidget {
  final Locale? previewLocale;
  final TransitionBuilder? previewBuilder;

  const LocalCheckApp({
    super.key,
    this.previewLocale,
    this.previewBuilder,
  });

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'LOCALCHECK',
      debugShowCheckedModeBanner: false,
      locale: previewLocale,
      builder: previewBuilder,
      theme: ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: kWhite,
        colorScheme: const ColorScheme.light(
          primary: kGraphite900,
          onPrimary: kWhite,
          secondary: kGraphite800,
          surface: kWhite,
          onSurface: kGraphite900,
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: kWhite,
          foregroundColor: kGraphite900,
          elevation: 0,
          scrolledUnderElevation: 0,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: kWhite,
          isDense: true,
          contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(8),
            borderSide: const BorderSide(color: kInputBorder),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(8),
            borderSide: const BorderSide(color: kInputBorder),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(8),
            borderSide: const BorderSide(color: kGraphite900, width: 1.4),
          ),
        ),
      ),
      home: const LocalCheckWorkspaceShell(),
    );
  }
}

class LocalCheckWorkspaceShell extends StatefulWidget {
  const LocalCheckWorkspaceShell({super.key});

  @override
  State<LocalCheckWorkspaceShell> createState() => _LocalCheckWorkspaceShellState();
}

class _LocalCheckWorkspaceShellState extends State<LocalCheckWorkspaceShell>
    with SingleTickerProviderStateMixin {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  late final AnimationController _anim3D;
  int _heroLayerIdx = 0;

  // Navigation pages matching Base44 Panel exactly:
  // 0 Resumen | 1 Nueva evaluación (6 steps) | 2 Mis propiedades | 3 Pasaportes | 4 Comparador | 5 Informes | 6 Suscripción | 7 Configuración
  int _pageIndex = 0;

  // Auth state
  String? _authToken;
  Map<String, dynamic>? _user;
  Map<String, dynamic> _authConfig = {};
  GoogleSignIn? _googleSignIn;
  List<Map<String, String>> _liveCommunes = List<Map<String, String>>.from(_communesList);

  // Carpeta de Patente ($50.000) state
  String _carpetaCommuneId = 'providencia';
  final TextEditingController _carpetaAddrCtrl = TextEditingController();
  final TextEditingController _carpetaRubroCtrl = TextEditingController();
  String _carpetaPatentType = 'comercial';
  String _carpetaApplicantType = 'persona_natural';
  bool _carpetaLoading = false;
  Map<String, dynamic>? _carpetaData;
  String? _carpetaOrderCode;

  // Glosario state
  List<Map<String, dynamic>> _glossaryCats = _defaultGlossaryCats;
  final TextEditingController _glossarySearchCtrl = TextEditingController();
  String _glossaryCatFilter = 'todas';

  // Workspace data (scoped per user/device, zero fictitious data)
  List<Map<String, dynamic>> _properties = [];
  List<Map<String, dynamic>> _reports = [];
  final Set<String> _cmpSelectedIds = {};
  String _cmpActivityId = 'cafeteria';
  List<Map<String, dynamic>> _cmpMatrix = [];

  // 6-Step Wizard State
  int _wizStep = 1;
  final TextEditingController _streetCtrl = TextEditingController();
  final TextEditingController _numCtrl = TextEditingController();
  final TextEditingController _customRubroCtrl = TextEditingController();
  String _communeId = 'providencia';
  String _catFilter = 'gastronomia';
  String _activityId = 'cafeteria';
  bool _lookupLoading = false;
  String? _liveLookupSummary;

  // Emprende $100.000 SII state
  final TextEditingController _empIdeaCtrl = TextEditingController();
  final TextEditingController _empRutCtrl = TextEditingController();
  final TextEditingController _empEmailCtrl = TextEditingController();
  String _empHasSiiKey = 'si';
  bool _empWorksHome = false;
  bool _empAccepted = false;
  Map<String, dynamic>? _empProposal;
  String? _empOrderCode;
  final TextEditingController _areaCtrl = TextEditingController(text: '120');
  final TextEditingController _pubAreaCtrl = TextEditingController(text: '80');
  String _propertyType = 'Local comercial';
  String _cipStatus = 'no_aportado';
  String _hasReception = 'por_confirmar';
  String _isCommercial = 'por_confirmar';
  String _copropiedad = 'no_aplica';
  final TextEditingController _obsCtrl = TextEditingController();
  final List<Map<String, String>> _wizDocs = [];
  String _docTypeDraft = 'CIP';
  bool _includeSynthesis = true;
  bool _evaluating = false;
  Map<String, dynamic>? _activePassport;

  // Config / White-label controllers
  final TextEditingController _wlNameCtrl = TextEditingController();
  final TextEditingController _wlBrokerCtrl = TextEditingController();
  final TextEditingController _wlEmailCtrl = TextEditingController();
  final TextEditingController _wlPhoneCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _anim3D = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 10),
    )..repeat();
    _bootstrapSession();
  }

  @override
  void dispose() {
    _anim3D.dispose();
    _streetCtrl.dispose();
    _numCtrl.dispose();
    _customRubroCtrl.dispose();
    _empIdeaCtrl.dispose();
    _empRutCtrl.dispose();
    _empEmailCtrl.dispose();
    _carpetaAddrCtrl.dispose();
    _carpetaRubroCtrl.dispose();
    _glossarySearchCtrl.dispose();
    _areaCtrl.dispose();
    _pubAreaCtrl.dispose();
    _obsCtrl.dispose();
    _wlNameCtrl.dispose();
    _wlBrokerCtrl.dispose();
    _wlEmailCtrl.dispose();
    _wlPhoneCtrl.dispose();
    super.dispose();
  }

  String get _resolvedApi => kApiBase;

  Future<void> _bootstrapSession() async {
    final prefs = await SharedPreferences.getInstance();
    _authToken = prefs.getString('lc_token_v3');
    final savedU = prefs.getString('lc_user_v3');
    if (savedU != null) {
      try {
        _user = jsonDecode(savedU) as Map<String, dynamic>;
      } catch (_) {}
    }

    try {
      final cfgRes = await http
          .get(Uri.parse('$_resolvedApi/api/auth/config'))
          .timeout(const Duration(seconds: 4));
      if (cfgRes.statusCode == 200) {
        _authConfig = jsonDecode(cfgRes.body) as Map<String, dynamic>;
      }
      final bootRes = await http
          .get(Uri.parse('$_resolvedApi/api/bootstrap'))
          .timeout(const Duration(seconds: 5));
      if (bootRes.statusCode == 200) {
        final b = jsonDecode(bootRes.body) as Map<String, dynamic>;
        final rawC = b['communes'];
        if (rawC is List && rawC.isNotEmpty) {
          _liveCommunes = rawC
              .map((c) => {
                    'id': c['id'].toString(),
                    'name': '${c['name']} (${c['region'].toString().replaceFirst('Región de ', '').replaceFirst('Región del ', '')})',
                  })
              .toList();
        }
        final rawG = b['glossary'];
        if (rawG is List && rawG.isNotEmpty) {
          _glossaryCats = rawG.map((g) => Map<String, dynamic>.from(g as Map)).toList();
        }
      }
    } catch (_) {}

    await _loadScopedData();
    if (mounted) setState(() {});
  }

  Map<String, String> _authHeaders({bool json = false}) {
    return {
      if (json) 'Content-Type': 'application/json',
      if (_authToken != null && _authToken!.isNotEmpty) 'Authorization': 'Bearer $_authToken',
    };
  }

  bool get _isAdminFree => _user?['unlimitedFreeAccess'] == true || _user?['role'] == 'admin';

  String get _scopeKey => _user != null ? '_${_user!['id']}' : '_guest';

  Future<void> _loadScopedData() async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final rawP = prefs.getString('lc_props_v3$_scopeKey');
      _properties = rawP != null
          ? (jsonDecode(rawP) as List).map((e) => Map<String, dynamic>.from(e as Map)).toList()
          : [];
      final rawR = prefs.getString('lc_reps_v3$_scopeKey');
      _reports = rawR != null
          ? (jsonDecode(rawR) as List).map((e) => Map<String, dynamic>.from(e as Map)).toList()
          : [];
      final rawW = prefs.getString('lc_wl_v3$_scopeKey');
      if (rawW != null) {
        final w = jsonDecode(rawW) as Map<String, dynamic>;
        _wlNameCtrl.text = (w['agencyName'] ?? '').toString();
        _wlBrokerCtrl.text = (w['brokerName'] ?? '').toString();
        _wlEmailCtrl.text = (w['brokerEmail'] ?? '').toString();
        _wlPhoneCtrl.text = (w['brokerPhone'] ?? '').toString();
      }
    } catch (_) {
      _properties = [];
      _reports = [];
    }
  }

  Future<void> _saveScopedData() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('lc_props_v3$_scopeKey', jsonEncode(_properties));
    await prefs.setString('lc_reps_v3$_scopeKey', jsonEncode(_reports));
    await prefs.setString(
      'lc_wl_v3$_scopeKey',
      jsonEncode({
        'agencyName': _wlNameCtrl.text.trim(),
        'brokerName': _wlBrokerCtrl.text.trim(),
        'brokerEmail': _wlEmailCtrl.text.trim(),
        'brokerPhone': _wlPhoneCtrl.text.trim(),
      }),
    );
  }

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: kGraphite900,
        content: Text(msg, style: const TextStyle(color: kWhite, fontSize: 12.5)),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  /* =========================================================
     REAL GOOGLE & APPLE & EMAIL AUTHENTICATION
     ========================================================= */
  Future<String?> _signInWithGoogle() async {
    try {
      final clientId = (_authConfig['googleClientId'] ?? kGoogleWebClientId).toString().trim();
      _googleSignIn ??= GoogleSignIn(
        scopes: const ['email', 'profile'],
        clientId: kIsWeb ? clientId : null,
        serverClientId: !kIsWeb ? clientId : null,
      );
      final acc = await _googleSignIn!.signIn();
      if (acc == null) return 'Inicio con Google cancelado.';
      final auth = await acc.authentication;
      final resp = await http.post(
        Uri.parse('$_resolvedApi/api/auth/google'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'idToken': auth.idToken, 'accessToken': auth.accessToken}),
      ).timeout(const Duration(seconds: 15));
      final j = jsonDecode(resp.body) as Map<String, dynamic>;
      if (j['ok'] == true) {
        await _setLoggedInUser(Map<String, dynamic>.from(j['user'] as Map), j['token'].toString());
        return null;
      }
      return (j['error'] ?? 'No se pudo autenticar con Google.').toString();
    } catch (e) {
      final msg = e.toString();
      if (msg.contains('popup_closed')) {
        return 'La ventana de Google se cerró antes de completar el acceso. Si estás en el visor dentro de un panel, abre http://127.0.0.1:5176 directo en Chrome.';
      }
      return 'Error Google Sign-In: $e';
    }
  }

  Future<String?> _signInWithApple() async {
    try {
      final isAppleNative = !kIsWeb &&
          (defaultTargetPlatform == TargetPlatform.iOS ||
              defaultTargetPlatform == TargetPlatform.macOS);
      final appleClientId = (_authConfig['appleClientId'] ?? '').toString().trim();
      if (!isAppleNative && (_authConfig['appleWebEnabled'] != true || appleClientId.isEmpty)) {
        return 'Sign in with Apple está activo nativamente en iPhone/iOS. En el visor web ingresa con Google o correo.';
      }
      final redirectUri =
          (_authConfig['appleRedirectUri'] ?? '$_resolvedApi/api/auth/apple/callback').toString();
      final cred = await SignInWithApple.getAppleIDCredential(
        scopes: [AppleIDAuthorizationScopes.email, AppleIDAuthorizationScopes.fullName],
        webAuthenticationOptions: !isAppleNative
            ? WebAuthenticationOptions(
                clientId: appleClientId,
                redirectUri: Uri.parse(redirectUri),
              )
            : null,
      );
      final resp = await http.post(
        Uri.parse('$_resolvedApi/api/auth/apple'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'identityToken': cred.identityToken,
          'givenName': cred.givenName,
          'familyName': cred.familyName,
          'email': cred.email,
        }),
      );
      final j = jsonDecode(resp.body) as Map<String, dynamic>;
      if (j['ok'] == true) {
        await _setLoggedInUser(Map<String, dynamic>.from(j['user'] as Map), j['token'].toString());
        return null;
      }
      return (j['error'] ?? 'No se pudo iniciar con Apple.').toString();
    } catch (e) {
      return 'Error Apple Sign-In: $e';
    }
  }

  Future<void> _setLoggedInUser(Map<String, dynamic> user, String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('lc_token_v3', token);
    await prefs.setString('lc_user_v3', jsonEncode(user));
    _authToken = token;
    _user = user;
    await _loadScopedData();
    if (mounted) setState(() {});
    _toast('Sesión iniciada: ${user['name']}');
  }

  Future<void> _logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('lc_token_v3');
    await prefs.remove('lc_user_v3');
    _authToken = null;
    _user = null;
    await _loadScopedData();
    if (mounted) setState(() {});
    _toast('Sesión cerrada.');
  }

  void _openAuthModal() {
    final nameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    bool isRegister = false;
    String errText = '';

    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => AlertDialog(
          backgroundColor: kWhite,
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: kBorder),
          ),
          contentPadding: const EdgeInsets.all(24),
          content: SizedBox(
            width: 360,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ClipOval(
                    child: Image.asset('assets/localcheck_logo_round.png', width: 48, height: 48),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    isRegister ? 'Crear cuenta' : 'Bienvenido a LOCALCHECK',
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w400, letterSpacing: -0.4),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Accede con Google, Apple o tu correo electrónico',
                    style: TextStyle(fontSize: 12.5, color: kGraphite500),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    height: 42,
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: kGraphite900,
                        side: const BorderSide(color: kInputBorder),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      onPressed: () async {
                        final err = await _signInWithGoogle();
                        if (err == null && ctx.mounted) {
                          Navigator.pop(ctx);
                        } else {
                          setS(() => errText = err ?? '');
                        }
                      },
                      icon: const Icon(Icons.g_mobiledata_rounded, size: 22),
                      label: const Text('Continuar con Google', style: TextStyle(fontSize: 13)),
                    ),
                  ),
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    height: 42,
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: kGraphite900,
                        side: const BorderSide(color: kInputBorder),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      onPressed: () async {
                        final err = await _signInWithApple();
                        if (err == null && ctx.mounted) {
                          Navigator.pop(ctx);
                        } else {
                          setS(() => errText = err ?? '');
                        }
                      },
                      icon: const Icon(Icons.apple, size: 19),
                      label: const Text('Continuar con Apple', style: TextStyle(fontSize: 13)),
                    ),
                  ),
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 14),
                    child: Divider(color: kBorder, height: 1),
                  ),
                  if (isRegister) ...[
                    TextField(
                      controller: nameCtrl,
                      decoration: const InputDecoration(labelText: 'Nombre completo'),
                    ),
                    const SizedBox(height: 10),
                  ],
                  TextField(
                    controller: emailCtrl,
                    decoration: const InputDecoration(labelText: 'Correo electrónico'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: passCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Contraseña'),
                  ),
                  if (errText.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Text(errText, style: const TextStyle(color: Color(0xFFBE123C), fontSize: 12)),
                  ],
                  const SizedBox(height: 14),
                  SizedBox(
                    width: double.infinity,
                    height: 40,
                    child: FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: kGraphite900,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      onPressed: () async {
                        try {
                          final ep = isRegister ? '/api/auth/register' : '/api/auth/login';
                          final r = await http.post(
                            Uri.parse('$_resolvedApi$ep'),
                            headers: {'Content-Type': 'application/json'},
                            body: jsonEncode({
                              'name': nameCtrl.text.trim(),
                              'email': emailCtrl.text.trim(),
                              'password': passCtrl.text,
                            }),
                          );
                          final j = jsonDecode(r.body) as Map<String, dynamic>;
                          if (j['ok'] == true) {
                            await _setLoggedInUser(
                              Map<String, dynamic>.from(j['user'] as Map),
                              j['token'].toString(),
                            );
                            if (ctx.mounted) Navigator.pop(ctx);
                          } else {
                            setS(() => errText = (j['error'] ?? 'Error de acceso').toString());
                          }
                        } catch (e) {
                          setS(() => errText = 'No se pudo conectar al servicio de acceso.');
                        }
                      },
                      child: Text(isRegister ? 'Crear cuenta' : 'Iniciar sesión'),
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextButton(
                    onPressed: () => setS(() {
                      isRegister = !isRegister;
                      errText = '';
                    }),
                    child: Text(
                      isRegister ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Crear cuenta',
                      style: const TextStyle(fontSize: 12, color: kGraphite600),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  /* =========================================================
     EVALUATION EXECUTION
     ========================================================= */
  Future<void> _executeWizard() async {
    if (_streetCtrl.text.trim().length < 3) {
      _toast('Ingresa la dirección del inmueble en la Etapa 1.');
      setState(() => _wizStep = 1);
      return;
    }
    setState(() => _evaluating = true);
    final payload = {
      'street': _streetCtrl.text.trim(),
      'streetNumber': _numCtrl.text.trim(),
      'communeId': _communeId,
      'activityIds': [_customRubroCtrl.text.trim().length >= 3 ? 'rubro_personalizado' : _activityId],
      'customRubro': _customRubroCtrl.text.trim(),
      'areaM2': int.tryParse(_areaCtrl.text.trim()) ?? 0,
      'publicAreaM2': int.tryParse(_pubAreaCtrl.text.trim()) ?? 0,
      'propertyType': _propertyType,
      'cipStatus': _cipStatus,
      'hasFinalReception': _hasReception,
      'isCommercialUnit': _isCommercial,
      'copropiedadStatus': _copropiedad,
      'observations': _obsCtrl.text.trim(),
      'documents': _wizDocs,
      'includeAiSummary': _includeSynthesis,
      'fetchLiveContext': true,
    };

    Map<String, dynamic>? passport;
    try {
      final res = await http
          .post(
            Uri.parse('$_resolvedApi/api/evaluations'),
            headers: _authHeaders(json: true),
            body: jsonEncode(payload),
          )
          .timeout(const Duration(seconds: 5));
      if (res.statusCode == 201) {
        final j = jsonDecode(res.body) as Map<String, dynamic>;
        if (j['unlocked'] == false) {
          setState(() => _evaluating = false);
          final tl = j['timeline'] as Map<String, dynamic>?;
          _toast(
            'Evaluación lista (${tl?['daysLabel'] ?? '7 a 10 días hábiles'}). Paga \$50.000 para desbloquear tu informe verificado.',
          );
          return;
        }
        passport = Map<String, dynamic>.from(j['passport'] as Map);
      }
    } catch (_) {}

    passport ??= _fallbackLocalEvaluate(payload);

    setState(() {
      _evaluating = false;
      _activePassport = passport;
      _properties.insert(0, passport!);
      _reports.insert(0, {
        'title': '${passport['activityResults'][0]['activityName']} — ${passport['property']['address']}',
        'type': 'Evaluación',
        'code': passport['brokerCode'],
        'date': DateTime.now().toIso8601String().substring(0, 10),
      });
      _wizStep = 6;
    });
    await _saveScopedData();
    _toast('Evaluación completada.');
  }

  Map<String, dynamic> _fallbackLocalEvaluate(Map<String, dynamic> p) {
    final addr = [p['street'], p['streetNumber']].where((s) => s.toString().isNotEmpty).join(' ');
    final commName = _communesList.firstWhere((c) => c['id'] == p['communeId'])['name']!;
    final act = _allActivities.firstWhere((a) => a['id'] == p['activityIds'][0]);
    String st = 'INSUFICIENTE';
    String lbl = 'Información insuficiente';
    if (p['cipStatus'] == 'prohibido_cip' || p['copropiedadStatus'] == 'prohibe_giro') {
      st = 'INCOMPATIBLE';
      lbl = 'Incompatibilidad detectada';
    } else if (p['cipStatus'] == 'permitido_cip' && p['hasFinalReception'] == 'si') {
      st = 'FAVORABLE';
      lbl = 'Favorable según antecedentes encontrados';
    } else if (p['cipStatus'] == 'condicionado_cip' || p['cipStatus'] == 'permitido_cip') {
      st = 'CONDICIONADO';
      lbl = 'Condicionado';
    }
    return {
      'id': 'pas_${DateTime.now().millisecondsSinceEpoch}',
      'brokerCode': 'PAS-2026-${1000 + DateTime.now().second * 17}',
      'updatedAt': DateTime.now().toIso8601String().substring(0, 10),
      'overallStatus': st,
      'overallStatusShort': st == 'INSUFICIENTE' ? 'Información insuficiente' : lbl,
      'overallStatusLabel': lbl,
      'property': {
        'address': addr,
        'communeId': p['communeId'],
        'communeName': commName,
        'areaM2': p['areaM2'],
        'propertyType': p['propertyType'],
        'cipStatus': p['cipStatus'],
      },
      'documents': p['documents'],
      'activityResults': [
        {
          'activityId': act['id'],
          'activityName': act['name'],
          'categoryName': act['cat'],
          'status': st,
          'statusShort': st == 'INSUFICIENTE' ? 'Información insuficiente' : lbl,
          'statusLabel': lbl,
          'summary':
              'Evaluación preliminar basada en antecedentes declarados para ${act['name']} en $commName. No reemplaza CIP ni certificados oficiales.',
          'findings': [
            {
              'kind': 'Antecedente revisado',
              'title': 'Verificación documental preliminar',
              'evidence': 'Estado CIP declarado: ${p['cipStatus']} · Tipo: ${p['propertyType']}.',
              'source': 'Ordenanza Local PRC $commName / OGUC',
            }
          ],
        }
      ],
      'consolidatedMissingDocs': st == 'FAVORABLE'
          ? []
          : [
              {'doc': 'Certificado de Informaciones Previas (CIP) y Recepción Definitiva DOM'}
            ],
    };
  }

  /* =========================================================
     UI PRIMITIVES (PURE WHITE & GRAPHITE)
     ========================================================= */
  Widget _eyebrow(String text) {
    return Text(
      text.toUpperCase(),
      style: const TextStyle(
        fontFamily: 'monospace',
        fontSize: 9.5,
        letterSpacing: 1.8,
        color: kGraphite500,
        fontWeight: FontWeight.w500,
      ),
    );
  }

  Widget _statusBadge(String code, String label) {
    Color bg = kSecondaryBg;
    Color bd = kBorder;
    Color fg = kGraphite600;
    Color dot = kGraphite500;
    if (code == 'FAVORABLE') {
      bg = const Color(0xFFECFDF5);
      bd = const Color(0xFFA7F3D0);
      fg = const Color(0xFF065F46);
      dot = const Color(0xFF10B981);
    } else if (code == 'CONDICIONADO') {
      bg = const Color(0xFFFFFBEB);
      bd = const Color(0xFFFDE68A);
      fg = const Color(0xFF92400E);
      dot = const Color(0xFFF59E0B);
    } else if (code == 'INCOMPATIBLE') {
      bg = const Color(0xFFFFF1F2);
      bd = const Color(0xFFFECDD3);
      fg = const Color(0xFF9F1239);
      dot = const Color(0xFFF43F5E);
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3.5),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: bd),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(width: 6, height: 6, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
          const SizedBox(width: 5),
          Flexible(
            child: Text(
              label,
              style: TextStyle(color: fg, fontSize: 11, fontWeight: FontWeight.w500),
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }

  Widget _card({required Widget child, EdgeInsets padding = const EdgeInsets.all(16), Color? color}) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? kWhite,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color == kGraphite900 ? kGraphite900 : kBorder),
      ),
      child: Material(color: Colors.transparent, child: child),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isIOS = Theme.of(context).platform == TargetPlatform.iOS;

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: kWhite,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(60),
        child: Container(
          decoration: const BoxDecoration(
            color: kWhite,
            border: Border(bottom: BorderSide(color: kBorder)),
          ),
          child: SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              child: Row(
                children: [
                  // ONLY Round Logo as principal logo!
                  ClipOval(
                    child: Image.asset('assets/localcheck_logo_round.png', width: 32, height: 32, fit: BoxFit.cover),
                  ),
                  const SizedBox(width: 9),
                  const Text(
                    'LOCAL',
                    style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, letterSpacing: 2.2, color: kGraphite900),
                  ),
                  const Text(
                    'CHECK',
                    style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, letterSpacing: 2.2, color: kGraphite500),
                  ),
                  const Spacer(),
                  if (_user == null)
                    TextButton(
                      onPressed: _openAuthModal,
                      child: const Text('Acceder', style: TextStyle(fontSize: 12.5, color: kGraphite900)),
                    ),
                  const SizedBox(width: 4),
                  InkWell(
                    borderRadius: BorderRadius.circular(8),
                    onTap: () => _scaffoldKey.currentState?.openDrawer(),
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: kBorder),
                      ),
                      alignment: Alignment.center,
                      child: const Icon(Icons.menu_rounded, size: 19, color: kGraphite900),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      drawer: _buildBase44Drawer(),
      body: SafeArea(
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 240),
          switchInCurve: Curves.easeOutCubic,
          child: KeyedSubtree(
            key: ValueKey<int>(_pageIndex),
            child: _buildCurrentPage(isIOS),
          ),
        ),
      ),
    );
  }

  /* =========================================================
     3-LINE DRAWER MATCHING BASE44 SIDEBAR 1:1
     ========================================================= */
  Widget _buildBase44Drawer() {
    final navItems = [
      (0, Icons.dashboard_outlined, 'Inicio · Mi Ruta'),
      (1, Icons.add_circle_outline, '1. Evaluar un local'),
      (9, Icons.fact_check_outlined, '2. Carpeta de Patente'),
      (8, Icons.auto_awesome_outlined, '3. Inicio de Actividades'),
      (2, Icons.apartment_outlined, 'Mis propiedades'),
      (3, Icons.folder_open_outlined, 'Pasaportes comerciales'),
      (4, Icons.compare_arrows_outlined, 'Comparador'),
      (5, Icons.description_outlined, 'Informes'),
      (6, Icons.credit_card_outlined, 'Mi suscripción'),
      (7, Icons.settings_outlined, 'Configuración'),
      (10, Icons.menu_book_outlined, 'Glosario'),
    ];

    final userName = _user?['name']?.toString() ?? 'Sesión local';
    final userSub = _user != null ? 'Usuario individual' : 'Toca para iniciar sesión';
    final initials = userName
        .split(' ')
        .where((s) => s.isNotEmpty)
        .map((s) => s[0])
        .take(2)
        .join()
        .toUpperCase();

    return Drawer(
      width: 276,
      backgroundColor: kWhite,
      surfaceTintColor: Colors.transparent,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              height: 60,
              padding: const EdgeInsets.symmetric(horizontal: 18),
              decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: kBorder))),
              child: Row(
                children: [
                  ClipOval(
                    child: Image.asset('assets/localcheck_logo_round.png', width: 32, height: 32),
                  ),
                  const SizedBox(width: 9),
                  const Text('LOCALCHECK', style: TextStyle(fontWeight: FontWeight.w600, letterSpacing: 2, fontSize: 14)),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 16, 8),
              child: _eyebrow('ESPACIO DE TRABAJO'),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                children: navItems.map((it) {
                  final active = _pageIndex == it.$1;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 3),
                    child: Material(
                      color: active ? kGraphite900 : Colors.transparent,
                      borderRadius: BorderRadius.circular(8),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(8),
                        onTap: () {
                          setState(() {
                            _pageIndex = it.$1;
                            if (it.$1 == 1 && _wizStep == 6) _wizStep = 1;
                          });
                          Navigator.pop(context);
                        },
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          child: Row(
                            children: [
                              Icon(it.$2, size: 17, color: active ? kWhite : kGraphite500),
                              const SizedBox(width: 10),
                              Text(
                                it.$3,
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: active ? FontWeight.w500 : FontWeight.w400,
                                  color: active ? kWhite : kGraphite800,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
            ),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: const BoxDecoration(border: Border(top: BorderSide(color: kBorder))),
              child: InkWell(
                borderRadius: BorderRadius.circular(8),
                onTap: () {
                  Navigator.pop(context);
                  if (_user == null) {
                    _openAuthModal();
                  } else {
                    setState(() => _pageIndex = 7);
                  }
                },
                child: Padding(
                  padding: const EdgeInsets.all(6),
                  child: Row(
                    children: [
                      Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(
                          color: kSecondaryBg,
                          shape: BoxShape.circle,
                          border: Border.all(color: kBorder),
                        ),
                        alignment: Alignment.center,
                        child: Text(initials, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600)),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(userName, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500), overflow: TextOverflow.ellipsis),
                            Text(userSub, style: const TextStyle(fontSize: 10.5, color: kGraphite500), overflow: TextOverflow.ellipsis),
                          ],
                        ),
                      ),
                      if (_user != null)
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          icon: const Icon(Icons.logout_rounded, size: 16, color: kGraphite500),
                          onPressed: _logout,
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCurrentPage(bool isIOS) {
    switch (_pageIndex) {
      case 0:
        return _buildResumen();
      case 1:
        return _buildNuevaEvaluacion();
      case 2:
        return _buildMisPropiedades();
      case 3:
        return _buildPasaportes();
      case 4:
        return _buildComparador();
      case 5:
        return _buildInformes();
      case 6:
        return _buildSuscripcion(isIOS);
      case 7:
        return _buildConfiguracion();
      case 8:
        return _buildEmprendePage(isIOS);
      case 9:
        return _buildCarpetaPatentePage(isIOS);
      case 10:
        return _buildGlosarioPage();
      default:
        return _buildResumen();
    }
  }

  /* PAGE 0: RESUMEN */
  Widget _buildResumen() {
    final firstName = _user != null ? _user!['name'].toString().split(' ').first : 'Bienvenido';
    final totalProps = _properties.length;
    final pending = _properties.where((p) => p['overallStatus'] != 'FAVORABLE').length;

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: _wizStep / 6.0),
            duration: const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            builder: (_, val, __) => LinearProgressIndicator(
              value: val,
              minHeight: 3.5,
              backgroundColor: kSecondaryBg,
              valueColor: const AlwaysStoppedAnimation<Color>(kCobalt),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _eyebrow('RESUMEN'),
        const SizedBox(height: 4),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(
              child: Text(
                'Hola, $firstName.',
                style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w300, letterSpacing: -0.8),
              ),
            ),
            FilledButton.icon(
              style: FilledButton.styleFrom(
                backgroundColor: kGraphite900,
                padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
              ),
              onPressed: () => setState(() {
                _wizStep = 1;
                _pageIndex = 1;
              }),
              icon: const Icon(Icons.add, size: 15),
              label: const Text('Nueva evaluación', style: TextStyle(fontSize: 12)),
            ),
          ],
        ),
        const SizedBox(height: 4),
        const Text(
          'Estado de tus evaluaciones, propiedades y pasaportes comerciales.',
          style: TextStyle(fontSize: 13, color: kGraphite500),
        ),
        const SizedBox(height: 14),
        // 3D Isometric Architectural Hero Card (70% energy on Home)
        _buildExecutive3DHeroCard(),
        const SizedBox(height: 14),
        // Viaje Guiado en Pirámide (de menor a mayor escalón, sin precios en navegación)
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _eyebrow('TU VIAJE EN PIRÁMIDE · 346 COMUNAS DE CHILE'),
              const SizedBox(height: 6),
              const Text('Avanza escalón por escalón', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
              const SizedBox(height: 10),
              _pyramidRow('ESCALÓN 3', 'Inicio de Actividades SII', 'Categoría SII, autollenado y Clave SII', kIndigo, () => setState(() => _pageIndex = 8)),
              const SizedBox(height: 8),
              _pyramidRow('ESCALÓN 2', 'Carpeta de Patente (1 a 1)', 'Lista oficial por comuna y auditoría de archivos', kEmerald, () => setState(() => _pageIndex = 9)),
              const SizedBox(height: 8),
              _pyramidRow('ESCALÓN 1 · BASE', 'Evaluar un local', 'Chequeo de dirección y Pasaporte Comercial', kCobalt, () => setState(() {
                _wizStep = 1;
                _pageIndex = 1;
              })),
            ],
          ),
        ),
        const SizedBox(height: 14),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.48,
          children: [
            _kpiTile('EVALUACIONES', '$totalProps', 'Total registradas', Icons.assignment_outlined, kCobalt),
            _kpiTile('PROPIEDADES', '$totalProps', 'Inmuebles analizados', Icons.apartment_outlined, kIndigo),
            _kpiTile('PASAPORTES', '$totalProps', 'Expedientes creados', Icons.folder_open_outlined, kEmerald),
            _kpiTile('PENDIENTES', '$pending', 'Por confirmar docs', Icons.schedule_outlined, kAmber),
          ],
        ),
        const SizedBox(height: 16),
        _card(
          padding: EdgeInsets.zero,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Últimas actividades', style: TextStyle(fontWeight: FontWeight.w500, fontSize: 14)),
                    GestureDetector(
                      onTap: () => setState(() => _pageIndex = 5),
                      child: const Text('Ver informes →', style: TextStyle(fontSize: 12, color: kGraphite500)),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1, color: kBorder),
              if (_properties.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 34, horizontal: 18),
                  child: Column(
                    children: [
                      const Icon(Icons.auto_awesome_outlined, size: 22, color: kGraphite500),
                      const SizedBox(height: 8),
                      const Text('Aún no has realizado evaluaciones.', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w500)),
                      const SizedBox(height: 12),
                      FilledButton(
                        style: FilledButton.styleFrom(
                          backgroundColor: kGraphite900,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        ),
                        onPressed: () => setState(() {
                          _wizStep = 1;
                          _pageIndex = 1;
                        }),
                        child: const Text('Crear la primera →', style: TextStyle(fontSize: 12)),
                      ),
                    ],
                  ),
                )
              else
                ..._properties.take(4).map((p) {
                  final act = p['activityResults'][0];
                  return ListTile(
                    onTap: () => setState(() {
                      _activePassport = p;
                      _wizStep = 6;
                      _pageIndex = 1;
                    }),
                    title: Text(act['activityName'].toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
                    subtitle: Text('${p['property']['address']}, ${p['property']['communeName']}', style: const TextStyle(fontSize: 11.5, color: kGraphite500)),
                    trailing: _statusBadge(p['overallStatus'].toString(), p['overallStatusShort'].toString()),
                  );
                }),
            ],
          ),
        ),
        const SizedBox(height: 14),
        _card(
          color: kGraphite900,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('MI PLAN', style: TextStyle(fontFamily: 'monospace', fontSize: 9.5, letterSpacing: 1.8, color: Colors.white54)),
              const SizedBox(height: 6),
              Text(
                _user?['planName']?.toString() ?? 'Sin plan activo',
                style: const TextStyle(color: kWhite, fontSize: 16.5, fontWeight: FontWeight.w500),
              ),
              const SizedBox(height: 4),
              const Text('Ordena la factibilidad comercial de tu cartera.', style: TextStyle(color: Colors.white70, fontSize: 12)),
              const SizedBox(height: 12),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  backgroundColor: kWhite,
                  foregroundColor: kGraphite900,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
                onPressed: () => setState(() => _pageIndex = 6),
                child: const Text('Ver planes →', style: TextStyle(fontSize: 12)),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildExecutive3DHeroCard() {
    const layers = [
      ('CAPA 01 · 346 COMUNAS CHILE', 'Las 16 regiones y 346 comunas · fuentes verificadas a diario'),
      ('CAPA 02 · CARPETA 1 A 1', 'Requisitos exactos de patente + revisión de tus archivos'),
      ('CAPA 03 · TODOS LOS RUBROS', 'Inicio de Actividades SII + Patentes + Permisos'),
    ];
    final current = layers[_heroLayerIdx % layers.length];

    return GestureDetector(
      onTap: () => setState(() => _heroLayerIdx = (_heroLayerIdx + 1) % layers.length),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFF111318), Color(0xFF1E293B), Color(0xFF111318)],
          ),
          border: Border.all(color: const Color(0xFF334155)),
          boxShadow: [
            BoxShadow(
              color: kCobalt.withValues(alpha: 0.14),
              blurRadius: 24,
              offset: const Offset(0, 12),
            ),
          ],
        ),
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: kCobalt.withValues(alpha: 0.18),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: kCobaltLight.withValues(alpha: 0.45)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 6,
                        height: 6,
                        decoration: const BoxDecoration(color: kEmeraldBright, shape: BoxShape.circle),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        current.$1,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 9,
                          letterSpacing: 1.1,
                          color: Colors.white,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
                const Text(
                  'TOCA PARA ROTAR CAPA',
                  style: TextStyle(fontFamily: 'monospace', fontSize: 8.5, letterSpacing: 1.0, color: Colors.white54),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              height: 154,
              width: double.infinity,
              child: AnimatedBuilder(
                animation: _anim3D,
                builder: (_, __) => CustomPaint(
                  painter: _Hero3DIsometricPainter(
                    progress: _anim3D.value,
                    layerIdx: _heroLayerIdx,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              current.$2,
              style: const TextStyle(fontSize: 11.5, color: Colors.white70),
            ),
          ],
        ),
      ),
    );
  }

  Widget _pyramidRow(String badge, String title, String sub, Color accent, VoidCallback onTap) {
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: kMutedBg,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: accent.withValues(alpha: 0.35)),
        ),
        child: Row(
          children: [
            Container(width: 4, height: 34, decoration: BoxDecoration(color: accent, borderRadius: BorderRadius.circular(4))),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(badge, style: TextStyle(fontFamily: 'monospace', fontSize: 9, letterSpacing: 1.2, color: accent, fontWeight: FontWeight.w600)),
                  Text(title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: kGraphite900)),
                  Text(sub, style: const TextStyle(fontSize: 11, color: kGraphite500)),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward_ios_rounded, size: 13, color: kGraphite500),
          ],
        ),
      ),
    );
  }

  Widget _kpiTile(String label, String value, String sub, IconData icon, Color accent) {
    return Container(
      decoration: BoxDecoration(
        color: kWhite,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: kBorder),
        boxShadow: [
          BoxShadow(
            color: kGraphite900.withValues(alpha: 0.04),
            blurRadius: 12,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(11),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(height: 2.5, color: accent.withValues(alpha: 0.8)),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        _eyebrow(label),
                        Container(
                          width: 24,
                          height: 24,
                          decoration: BoxDecoration(
                            color: accent.withValues(alpha: 0.11),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Icon(icon, size: 13.5, color: accent),
                        ),
                      ],
                    ),
                    Text(value, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w300, height: 1)),
                    Text(sub, style: const TextStyle(fontSize: 10.5, color: kGraphite500), overflow: TextOverflow.ellipsis),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  /* PAGE 1: NUEVA EVALUACIÓN (6-STEP WIZARD) */
  Widget _buildNuevaEvaluacion() {
    if (_wizStep == 6 && _activePassport != null) {
      return _buildStep6Resultado(_activePassport!);
    }

    final steps = ['Dirección', 'Actividad', 'Inmueble', 'Docs', 'Evaluar'];

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: _wizStep / 6.0),
            duration: const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            builder: (_, val, __) => LinearProgressIndicator(
              value: val,
              minHeight: 3.5,
              backgroundColor: kSecondaryBg,
              valueColor: const AlwaysStoppedAnimation<Color>(kCobalt),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _eyebrow('NUEVA EVALUACIÓN'),
        const SizedBox(height: 4),
        const Text(
          'Evalúa la factibilidad comercial.',
          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w300, letterSpacing: -0.6),
        ),
        const SizedBox(height: 14),
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: List.generate(steps.length, (idx) {
                    final n = idx + 1;
                    final cur = _wizStep == n;
                    final done = _wizStep > n;
                    return Row(
                      children: [
                        Container(
                          width: 22,
                          height: 22,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: cur ? kGraphite900 : (done ? kSecondaryBg : kWhite),
                            border: Border.all(color: cur ? kGraphite900 : kBorder),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            done ? '✓' : '$n',
                            style: TextStyle(
                              fontSize: 10,
                              color: cur ? kWhite : kGraphite900,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          steps[idx],
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: cur ? FontWeight.w600 : FontWeight.w400,
                            color: cur ? kGraphite900 : kGraphite500,
                          ),
                        ),
                        if (idx < steps.length - 1)
                          Container(width: 14, height: 1, color: kBorder, margin: const EdgeInsets.symmetric(horizontal: 8)),
                      ],
                    );
                  }),
                ),
              ),
              const Padding(padding: EdgeInsets.symmetric(vertical: 14), child: Divider(height: 1, color: kBorder)),
              if (_wizStep == 1) _buildWiz1(),
              if (_wizStep == 2) _buildWiz2(),
              if (_wizStep == 3) _buildWiz3(),
              if (_wizStep == 4) _buildWiz4(),
              if (_wizStep == 5) _buildWiz5(),
              const SizedBox(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  TextButton(
                    onPressed: _wizStep > 1 ? () => setState(() => _wizStep -= 1) : null,
                    child: const Text('← Atrás'),
                  ),
                  if (_wizStep < 5)
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: kGraphite900,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      onPressed: () {
                        if (_wizStep == 1 && _streetCtrl.text.trim().length < 3) {
                          _toast('Ingresa la calle o avenida del inmueble.');
                          return;
                        }
                        setState(() => _wizStep += 1);
                      },
                      child: const Text('Continuar →', style: TextStyle(fontSize: 12.5)),
                    )
                  else
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: kGraphite900,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      onPressed: _evaluating ? null : _executeWizard,
                      child: Text(_evaluating ? 'Evaluando…' : 'Ejecutar evaluación →', style: const TextStyle(fontSize: 12.5)),
                    ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildWiz1() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Dirección', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: kGraphite600)),
        const SizedBox(height: 5),
        TextField(controller: _streetCtrl, decoration: const InputDecoration(hintText: 'Av. Providencia')),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Número', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: kGraphite600)),
                  const SizedBox(height: 5),
                  TextField(controller: _numCtrl, decoration: const InputDecoration(hintText: '1234')),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Comuna', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: kGraphite600)),
                  const SizedBox(height: 5),
                  DropdownButtonFormField<String>(
                    initialValue: _communeId,
                    isExpanded: true,
                    items: _liveCommunes
                        .map((c) => DropdownMenuItem(value: c['id'], child: Text(c['name']!, style: const TextStyle(fontSize: 13), overflow: TextOverflow.ellipsis)))
                        .toList(),
                    onChanged: (v) => setState(() => _communeId = v ?? 'providencia'),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: _lookupLoading
                ? null
                : () async {
                    if (_streetCtrl.text.trim().length < 3) {
                      _toast('Escribe primero la calle o avenida.');
                      return;
                    }
                    setState(() => _lookupLoading = true);
                    try {
                      final r = await http
                          .post(
                            Uri.parse('$_resolvedApi/api/lookup/address'),
                            headers: {'Content-Type': 'application/json'},
                            body: jsonEncode({
                              'street': _streetCtrl.text.trim(),
                              'streetNumber': _numCtrl.text.trim(),
                              'communeId': _communeId,
                            }),
                          )
                          .timeout(const Duration(seconds: 9));
                      final j = jsonDecode(r.body) as Map<String, dynamic>;
                      if (j['ok'] == true) {
                        setState(() => _liveLookupSummary = j['plainSummary']?.toString());
                      }
                    } catch (_) {
                      _toast('No se pudo consultar en línea ahora; puedes continuar igual.');
                    } finally {
                      if (mounted) setState(() => _lookupLoading = false);
                    }
                  },
            icon: const Icon(Icons.travel_explore_outlined, size: 16),
            label: Text(
              _lookupLoading ? 'Consultando dirección en línea…' : 'Buscar datos reales de esta dirección',
              style: const TextStyle(fontSize: 12),
            ),
          ),
        ),
        if (_liveLookupSummary != null) ...[
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(11),
            decoration: BoxDecoration(
              color: const Color(0xFFF0FDFA),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: kEmerald.withValues(alpha: 0.35)),
            ),
            child: Text(_liveLookupSummary!, style: const TextStyle(fontSize: 11.5, color: kGraphite800)),
          ),
        ],
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(11),
          decoration: BoxDecoration(
            color: kMutedBg,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: kBorder),
          ),
          child: const Text(
            'Cobertura completa: todas las 52 comunas de Santiago y la Región Metropolitana. Para confirmación 100% oficial siempre se revisa el CIP municipal.',
            style: TextStyle(fontSize: 11, color: kGraphite600),
          ),
        ),
      ],
    );
  }

  Widget _buildWiz2() {
    final cats = [
      ('gastronomia', 'Gastronomía'),
      ('salud', 'Salud'),
      ('comercio', 'Comercio'),
      ('servicios', 'Servicios'),
    ];
    final filtered = _allActivities.where((a) => a['catId'] == _catFilter).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          controller: _customRubroCtrl,
          decoration: const InputDecoration(
            labelText: 'Escribe cualquier rubro o idea de negocio (opcional)',
            hintText: 'Ej: Pizzería, barbería, taller mecánico, botillería, tienda online...',
          ),
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: cats.map((c) {
            final sel = _catFilter == c.$1;
            return ChoiceChip(
              selected: sel,
              selectedColor: kGraphite900,
              backgroundColor: kWhite,
              labelStyle: TextStyle(color: sel ? kWhite : kGraphite800, fontSize: 12),
              label: Text(c.$2),
              onSelected: (_) => setState(() => _catFilter = c.$1),
            );
          }).toList(),
        ),
        const SizedBox(height: 12),
        ...filtered.map((a) {
          final sel = _activityId == a['id'];
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: InkWell(
              borderRadius: BorderRadius.circular(10),
              onTap: () => setState(() => _activityId = a['id']!),
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: sel ? kMutedBg : kWhite,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: sel ? kGraphite900 : kBorder, width: sel ? 1.4 : 1),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(a['name']!, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
                          Text(a['desc']!, style: const TextStyle(fontSize: 11.5, color: kGraphite500)),
                        ],
                      ),
                    ),
                    Icon(
                      sel ? Icons.check_circle_rounded : Icons.radio_button_unchecked,
                      size: 18,
                      color: sel ? kGraphite900 : kInputBorder,
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }

  Widget _buildWiz3() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _areaCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Superficie (m²)'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: _pubAreaCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Atención público (m²)'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _propertyType,
          decoration: const InputDecoration(labelText: 'Tipo de propiedad'),
          items: ['Local comercial', 'Oficina', 'Casa', 'Galpón o bodega', 'Otro']
              .map((t) => DropdownMenuItem(value: t, child: Text(t, style: const TextStyle(fontSize: 13))))
              .toList(),
          onChanged: (v) => setState(() => _propertyType = v ?? 'Local comercial'),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _cipStatus,
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Antecedente CIP (Uso de suelo)'),
          items: const [
            DropdownMenuItem(value: 'no_aportado', child: Text('No sé / Sin CIP aún', style: TextStyle(fontSize: 13))),
            DropdownMenuItem(value: 'permitido_cip', child: Text('CIP indica uso permitido', style: TextStyle(fontSize: 13))),
            DropdownMenuItem(value: 'condicionado_cip', child: Text('CIP permite con condiciones', style: TextStyle(fontSize: 13))),
            DropdownMenuItem(value: 'prohibido_cip', child: Text('CIP prohíbe este giro', style: TextStyle(fontSize: 13))),
          ],
          onChanged: (v) => setState(() => _cipStatus = v ?? 'no_aportado'),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _hasReception,
          decoration: const InputDecoration(labelText: '¿Existe recepción definitiva?'),
          items: const [
            DropdownMenuItem(value: 'por_confirmar', child: Text('No sé / por confirmar', style: TextStyle(fontSize: 13))),
            DropdownMenuItem(value: 'si', child: Text('Sí', style: TextStyle(fontSize: 13))),
            DropdownMenuItem(value: 'no', child: Text('No', style: TextStyle(fontSize: 13))),
          ],
          onChanged: (v) => setState(() => _hasReception = v ?? 'por_confirmar'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _obsCtrl,
          maxLines: 2,
          decoration: const InputDecoration(labelText: 'Observaciones'),
        ),
      ],
    );
  }

  Widget _buildWiz4() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DropdownButtonFormField<String>(
          initialValue: _docTypeDraft,
          decoration: const InputDecoration(labelText: 'Tipo de documento'),
          items: ['CIP', 'Certificado de recepción definitiva', 'Planos', 'Reglamento de copropiedad', 'Otro']
              .map((t) => DropdownMenuItem(value: t, child: Text(t, style: const TextStyle(fontSize: 13))))
              .toList(),
          onChanged: (v) => setState(() => _docTypeDraft = v ?? 'CIP'),
        ),
        const SizedBox(height: 10),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: () {
              setState(() {
                _wizDocs.add({'name': '$_docTypeDraft-registrado.pdf', 'type': _docTypeDraft});
              });
              _toast('Documento registrado en el expediente.');
            },
            icon: const Icon(Icons.attach_file, size: 16),
            label: const Text('Registrar documento en expediente'),
          ),
        ),
        const SizedBox(height: 12),
        if (_wizDocs.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: kMutedBg,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: kBorder),
            ),
            child: const Text(
              'Sin documentos cargados. Puedes continuar: la evaluación declarará la documentación pendiente.',
              style: TextStyle(fontSize: 11.5, color: kGraphite500),
              textAlign: TextAlign.center,
            ),
          )
        else
          ..._wizDocs.asMap().entries.map(
                (e) => ListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  title: Text(e.value['name']!, style: const TextStyle(fontSize: 12.5)),
                  subtitle: Text(e.value['type']!, style: const TextStyle(fontSize: 11)),
                  trailing: IconButton(
                    icon: const Icon(Icons.close, size: 16),
                    onPressed: () => setState(() => _wizDocs.removeAt(e.key)),
                  ),
                ),
              ),
      ],
    );
  }

  Widget _buildWiz5() {
    final comm = _communesList.firstWhere((c) => c['id'] == _communeId)['name']!;
    final act = _allActivities.firstWhere((a) => a['id'] == _activityId)['name']!;
    final addr = [_streetCtrl.text.trim(), _numCtrl.text.trim()].where((s) => s.isNotEmpty).join(' ');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _summaryRow('DIRECCIÓN', addr),
        _summaryRow('COMUNA', comm),
        _summaryRow('ACTIVIDAD', act),
        _summaryRow('INMUEBLE', '$_propertyType · ${_areaCtrl.text} m²'),
        _summaryRow('DOCUMENTOS', '${_wizDocs.length} registrado(s)'),
        const SizedBox(height: 10),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          value: _includeSynthesis,
          activeColor: kGraphite900,
          title: const Text('Incluir síntesis estructurada', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500)),
          subtitle: const Text('Resume los hallazgos calculados sin inventar reglas.', style: TextStyle(fontSize: 11, color: kGraphite500)),
          onChanged: (v) => setState(() => _includeSynthesis = v ?? true),
        ),
      ],
    );
  }

  Widget _summaryRow(String k, String v) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          _eyebrow(k),
          Flexible(child: Text(v, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500), textAlign: TextAlign.right)),
        ],
      ),
    );
  }

  Widget _buildStep6Resultado(Map<String, dynamic> p) {
    final act = Map<String, dynamic>.from(p['activityResults'][0] as Map);
    final findings = List<Map<String, dynamic>>.from(act['findings'] as List? ?? []);
    final missing = List<Map<String, dynamic>>.from(p['consolidatedMissingDocs'] as List? ?? []);

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: _wizStep / 6.0),
            duration: const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            builder: (_, val, __) => LinearProgressIndicator(
              value: val,
              minHeight: 3.5,
              backgroundColor: kSecondaryBg,
              valueColor: const AlwaysStoppedAnimation<Color>(kCobalt),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(
            onPressed: () => setState(() => _pageIndex = 0),
            child: const Text('← Volver al resumen'),
          ),
        ),
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _eyebrow('RESULTADO DE EVALUACIÓN · ${p['brokerCode']}'),
              const SizedBox(height: 6),
              Text(act['activityName'].toString(), style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w400)),
              const SizedBox(height: 4),
              Text('${p['property']['address']}, ${p['property']['communeName']}', style: const TextStyle(fontSize: 12.5, color: kGraphite500)),
              const SizedBox(height: 10),
              _statusBadge(act['status'].toString(), act['statusLabel'].toString()),
              const SizedBox(height: 12),
              Text(act['summary'].toString(), style: const TextStyle(fontSize: 13, color: kGraphite600)),
            ],
          ),
        ),
        const SizedBox(height: 14),
        ...findings.map(
          (f) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: _card(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _eyebrow(f['kind']?.toString() ?? 'HALLAZGO'),
                  const SizedBox(height: 4),
                  Text(f['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 14)),
                  const SizedBox(height: 4),
                  Text(f['evidence']?.toString() ?? '', style: const TextStyle(fontSize: 12.5, color: kGraphite600)),
                  const SizedBox(height: 6),
                  Text('Fuente: ${f['source'] ?? ''}', style: const TextStyle(fontSize: 11, color: kGraphite500)),
                ],
              ),
            ),
          ),
        ),
        if (missing.isNotEmpty)
          _card(
            color: kMutedBg,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _eyebrow('DOCUMENTACIÓN PENDIENTE'),
                const SizedBox(height: 8),
                ...missing.map((m) => Padding(
                      padding: const EdgeInsets.only(bottom: 5),
                      child: Text('• ${m['doc']}', style: const TextStyle(fontSize: 12, color: kGraphite800)),
                    )),
              ],
            ),
          ),
      ],
    );
  }

  /* PAGE 2 & 3: MIS PROPIEDADES & PASAPORTES */
  Widget _buildMisPropiedades() => _buildPropertyCollection('MIS PROPIEDADES', 'Inmuebles analizados.');
  Widget _buildPasaportes() => _buildPropertyCollection('PASAPORTES COMERCIALES', 'Expedientes digitales.');

  Widget _buildPropertyCollection(String eyebrowText, String titleText) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: _wizStep / 6.0),
            duration: const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            builder: (_, val, __) => LinearProgressIndicator(
              value: val,
              minHeight: 3.5,
              backgroundColor: kSecondaryBg,
              valueColor: const AlwaysStoppedAnimation<Color>(kCobalt),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _eyebrow(eyebrowText),
        const SizedBox(height: 4),
        Text(titleText, style: const TextStyle(fontSize: 23, fontWeight: FontWeight.w300, letterSpacing: -0.6)),
        const SizedBox(height: 16),
        if (_properties.isEmpty)
          Container(
            padding: const EdgeInsets.symmetric(vertical: 46, horizontal: 20),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: kBorder),
            ),
            child: Column(
              children: [
                const Icon(Icons.folder_open_outlined, color: kGraphite500),
                const SizedBox(height: 8),
                const Text('Aún no hay registros', style: TextStyle(fontWeight: FontWeight.w500)),
                const SizedBox(height: 4),
                const Text('Evalúa un inmueble para crear su pasaporte comercial.', style: TextStyle(fontSize: 12, color: kGraphite500), textAlign: TextAlign.center),
                const SizedBox(height: 14),
                FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: kGraphite900),
                  onPressed: () => setState(() {
                    _wizStep = 1;
                    _pageIndex = 1;
                  }),
                  child: const Text('Evaluar una propiedad'),
                ),
              ],
            ),
          )
        else
          ..._properties.map(
            (p) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: _card(
                child: InkWell(
                  onTap: () => setState(() {
                    _activePassport = p;
                    _wizStep = 6;
                    _pageIndex = 1;
                  }),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(p['brokerCode'].toString(), style: const TextStyle(fontFamily: 'monospace', fontSize: 10.5, color: kGraphite500)),
                          _statusBadge(p['overallStatus'].toString(), p['overallStatusShort'].toString()),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(p['property']['address'].toString(), style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 15)),
                      Text('${p['property']['communeName']} · ${p['property']['propertyType']}', style: const TextStyle(fontSize: 12, color: kGraphite500)),
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }

  /* PAGE 4: COMPARADOR */
  Widget _buildComparador() {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: _wizStep / 6.0),
            duration: const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            builder: (_, val, __) => LinearProgressIndicator(
              value: val,
              minHeight: 3.5,
              backgroundColor: kSecondaryBg,
              valueColor: const AlwaysStoppedAnimation<Color>(kCobalt),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _eyebrow('COMPARADOR'),
        const SizedBox(height: 4),
        const Text('Compara hasta diez ubicaciones.', style: TextStyle(fontSize: 23, fontWeight: FontWeight.w300, letterSpacing: -0.6)),
        const SizedBox(height: 4),
        const Text('Contrasta tus propiedades bajo una misma actividad, sin puntajes inventados.', style: TextStyle(fontSize: 12.5, color: kGraphite500)),
        const SizedBox(height: 16),
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              DropdownButtonFormField<String>(
                initialValue: _cmpActivityId,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Actividad comercial'),
                items: _allActivities
                    .map((a) => DropdownMenuItem(value: a['id'], child: Text(a['name']!, style: const TextStyle(fontSize: 13))))
                    .toList(),
                onChanged: (v) => setState(() => _cmpActivityId = v ?? 'cafeteria'),
              ),
              const SizedBox(height: 12),
              Text('Propiedades (${_cmpSelectedIds.length}/10)', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500)),
              const SizedBox(height: 6),
              if (_properties.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: Text('Registra al menos 2 propiedades para compararlas.', style: TextStyle(fontSize: 12, color: kGraphite500)),
                )
              else
                ..._properties.map((p) {
                  final id = p['id'].toString();
                  final ch = _cmpSelectedIds.contains(id);
                  return CheckboxListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    activeColor: kGraphite900,
                    value: ch,
                    title: Text(p['property']['address'].toString(), style: const TextStyle(fontSize: 12.5)),
                    subtitle: Text(p['property']['communeName'].toString(), style: const TextStyle(fontSize: 11)),
                    onChanged: (val) {
                      setState(() {
                        if (val == true && _cmpSelectedIds.length < 10) {
                          _cmpSelectedIds.add(id);
                        } else {
                          _cmpSelectedIds.remove(id);
                        }
                      });
                    },
                  );
                }),
              const SizedBox(height: 10),
              FilledButton(
                style: FilledButton.styleFrom(backgroundColor: kGraphite900),
                onPressed: () {
                  final chosen = _properties.where((p) => _cmpSelectedIds.contains(p['id'])).toList();
                  if (chosen.length < 2) {
                    _toast('Selecciona al menos 2 propiedades.');
                    return;
                  }
                  setState(() => _cmpMatrix = chosen);
                },
                child: const Text('Comparar'),
              ),
            ],
          ),
        ),
        if (_cmpMatrix.isNotEmpty) ...[
          const SizedBox(height: 14),
          ..._cmpMatrix.map(
            (p) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: _card(
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(p['property']['address'].toString(), style: const TextStyle(fontWeight: FontWeight.w500)),
                          Text('${p['property']['communeName']} · ${p['property']['areaM2']} m²', style: const TextStyle(fontSize: 11.5, color: kGraphite500)),
                        ],
                      ),
                    ),
                    _statusBadge(p['overallStatus'].toString(), p['overallStatusShort'].toString()),
                  ],
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }

  /* PAGE 5: INFORMES */
  Widget _buildInformes() {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: _wizStep / 6.0),
            duration: const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            builder: (_, val, __) => LinearProgressIndicator(
              value: val,
              minHeight: 3.5,
              backgroundColor: kSecondaryBg,
              valueColor: const AlwaysStoppedAnimation<Color>(kCobalt),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _eyebrow('INFORMES'),
        const SizedBox(height: 4),
        const Text('Informes emitidos.', style: TextStyle(fontSize: 23, fontWeight: FontWeight.w300, letterSpacing: -0.6)),
        const SizedBox(height: 16),
        if (_reports.isEmpty)
          _card(
            child: const Padding(
              padding: EdgeInsets.symmetric(vertical: 28),
              child: Text('Aún no has generado informes.', textAlign: TextAlign.center, style: TextStyle(color: kGraphite500)),
            ),
          )
        else
          ..._reports.map(
            (r) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: _card(
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(r['title'].toString(), style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 13)),
                          Text('${r['code']} · ${r['date']}', style: const TextStyle(fontSize: 11, color: kGraphite500)),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(color: kSecondaryBg, borderRadius: BorderRadius.circular(99)),
                      child: Text(r['type'].toString(), style: const TextStyle(fontSize: 11)),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }

  /* PAGE 6: MI SUSCRIPCIÓN (CUMPLIMIENTO iOS SIN COBROS EXTERNOS NO-IAP) */
  Widget _buildSuscripcion(bool isIOS) {
    final plans = [
      ('Evaluación de Domicilio', '\$50.000', 'ESCALÓN 1 · APARTE'),
      ('Evaluación de Carpeta', '\$50.000', 'ESCALÓN 2 · APARTE'),
      ('Corredor Pro', '\$49.990 mensual', 'MENSUAL'),
      ('Inmobiliaria', '\$119.990 mensual', 'MENSUAL'),
      ('Comparación avanzada', 'desde \$149.990', 'POR PROYECTO'),
      ('Validación documental asistida', 'desde \$99.990', 'POR PROYECTO'),
    ];

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: _wizStep / 6.0),
            duration: const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            builder: (_, val, __) => LinearProgressIndicator(
              value: val,
              minHeight: 3.5,
              backgroundColor: kSecondaryBg,
              valueColor: const AlwaysStoppedAnimation<Color>(kCobalt),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _eyebrow('MI SUSCRIPCIÓN'),
        const SizedBox(height: 4),
        const Text('Plan contratado y capacidad.', style: TextStyle(fontSize: 23, fontWeight: FontWeight.w300, letterSpacing: -0.6)),
        const SizedBox(height: 14),
        _card(
          color: kGraphite900,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('PLAN ACTUAL', style: TextStyle(fontFamily: 'monospace', fontSize: 9.5, color: Colors.white54)),
              const SizedBox(height: 6),
              Text(_user?['planName']?.toString() ?? 'Sin plan activo', style: const TextStyle(color: kWhite, fontSize: 18)),
              const SizedBox(height: 6),
              Text('Evaluaciones registradas: ${_properties.length}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
            ],
          ),
        ),
        if (!isIOS) ...[
          const SizedBox(height: 14),
          ...plans.map(
            (pl) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: _card(
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _eyebrow(pl.$3),
                        const SizedBox(height: 3),
                        Text(pl.$1, style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 14.5)),
                      ],
                    ),
                    Text(pl.$2, style: const TextStyle(fontWeight: FontWeight.w400, fontSize: 15)),
                  ],
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }

  /* PAGE 7: CONFIGURACIÓN, MARCA BLANCA & ELIMINACIÓN DE CUENTA */
  Widget _buildConfiguracion() {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: _wizStep / 6.0),
            duration: const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            builder: (_, val, __) => LinearProgressIndicator(
              value: val,
              minHeight: 3.5,
              backgroundColor: kSecondaryBg,
              valueColor: const AlwaysStoppedAnimation<Color>(kCobalt),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _eyebrow('CONFIGURACIÓN'),
        const SizedBox(height: 4),
        const Text('Cuenta y marca de los informes.', style: TextStyle(fontSize: 23, fontWeight: FontWeight.w300, letterSpacing: -0.6)),
        const SizedBox(height: 14),
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _eyebrow('CUENTA'),
              const SizedBox(height: 8),
              Text(_user?['name']?.toString() ?? 'Sesión local', style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 16)),
              Text(_user?['email']?.toString() ?? 'Conecta tu cuenta con Google, Apple o correo', style: const TextStyle(fontSize: 12.5, color: kGraphite500)),
              const SizedBox(height: 12),
              if (_user == null)
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    style: FilledButton.styleFrom(backgroundColor: kGraphite900),
                    onPressed: _openAuthModal,
                    child: const Text('Iniciar sesión con Google / Apple / Correo'),
                  ),
                )
              else
                Row(
                  children: [
                    OutlinedButton(onPressed: _logout, child: const Text('Cerrar sesión')),
                    const SizedBox(width: 8),
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFBE123C)),
                      onPressed: () async {
                        if (_authToken != null) {
                          try {
                            await http.post(
                              Uri.parse('$_resolvedApi/api/auth/delete-account'),
                              headers: {'Authorization': 'Bearer $_authToken'},
                            );
                          } catch (_) {}
                        }
                        _properties.clear();
                        _reports.clear();
                        await _saveScopedData();
                        await _logout();
                        _toast('Cuenta eliminada permanentemente.');
                      },
                      child: const Text('Eliminar mi cuenta'),
                    ),
                  ],
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Marca blanca para informes', style: TextStyle(fontWeight: FontWeight.w500, fontSize: 15.5)),
              const SizedBox(height: 12),
              TextField(controller: _wlNameCtrl, decoration: const InputDecoration(labelText: 'Nombre comercial')),
              const SizedBox(height: 10),
              TextField(controller: _wlBrokerCtrl, decoration: const InputDecoration(labelText: 'Contacto responsable')),
              const SizedBox(height: 10),
              TextField(controller: _wlEmailCtrl, decoration: const InputDecoration(labelText: 'Correo de contacto')),
              const SizedBox(height: 10),
              TextField(controller: _wlPhoneCtrl, decoration: const InputDecoration(labelText: 'Teléfono de contacto')),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: kGraphite900),
                  onPressed: () async {
                    await _saveScopedData();
                    _toast('Marca blanca guardada.');
                  },
                  child: const Text('Guardar marca blanca'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        _card(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              ListTile(
                title: const Text('Política de Privacidad', style: TextStyle(fontSize: 13)),
                trailing: const Icon(Icons.open_in_new, size: 16),
                onTap: () => launchUrl(Uri.parse('$_resolvedApi/privacidad.html')),
              ),
              const Divider(height: 1, color: kBorder),
              ListTile(
                title: const Text('Términos de Uso', style: TextStyle(fontSize: 13)),
                trailing: const Icon(Icons.open_in_new, size: 16),
                onTap: () => launchUrl(Uri.parse('$_resolvedApi/terminos.html')),
              ),
            ],
          ),
        ),
      ],
    );
  }

  /* PAGE 8: EMPRENDE TODO-EN-UNO ($100.000 INICIO DE ACTIVIDADES SII + PERMISOS) */
  Widget _buildEmprendePage(bool isIOS) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        _eyebrow('DE LA IDEA A TU NEGOCIO'),
        const SizedBox(height: 4),
        const Text(
          'Emprende (\$100.000)',
          style: TextStyle(fontSize: 25, fontWeight: FontWeight.w300, letterSpacing: -0.7),
        ),
        const SizedBox(height: 4),
        const Text(
          'Te decimos en palabras simples qué categoría del SII te conviene más, autollenamos tus datos y tramitamos tu Inicio de Actividades (creamos tu Clave SII si aún no tienes).',
          style: TextStyle(fontSize: 12.5, color: kGraphite500),
        ),
        const SizedBox(height: 16),
        if (_empOrderCode != null) ...[
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFECFDF5),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFA7F3D0)),
            ),
            child: Text(
              '✓ Solicitud registrada ($_empOrderCode). Un especialista coordinará el pago de \$100.000 y el paso siguiente.',
              style: const TextStyle(fontSize: 12.5, color: Color(0xFF065F46), fontWeight: FontWeight.w500),
            ),
          ),
          const SizedBox(height: 14),
        ],
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _eyebrow('PAQUETE INICIO DE ACTIVIDADES · \$100.000'),
              const SizedBox(height: 10),
              TextField(
                controller: _empIdeaCtrl,
                decoration: const InputDecoration(
                  labelText: '¿Qué negocio quieres abrir?',
                  hintText: 'Ej: Cafetería, barbería, tienda online, taller...',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _empRutCtrl,
                decoration: const InputDecoration(labelText: 'Tu RUT (opcional)', hintText: '12.345.678-9'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _empEmailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Correo de contacto', hintText: 'tu@correo.cl'),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: _empHasSiiKey,
                isExpanded: true,
                decoration: const InputDecoration(labelText: '¿Tienes Clave Tributaria del SII?'),
                items: const [
                  DropdownMenuItem(value: 'si', child: Text('Sí, tengo clave del SII', style: TextStyle(fontSize: 12.5))),
                  DropdownMenuItem(
                    value: 'no',
                    child: Text('No tengo — créenmela dentro de los \$100.000', style: TextStyle(fontSize: 12.5)),
                  ),
                ],
                onChanged: (v) => setState(() => _empHasSiiKey = v ?? 'si'),
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Empezaré desde mi casa (evaluar Microempresa Familiar)', style: TextStyle(fontSize: 12.5)),
                value: _empWorksHome,
                onChanged: (v) => setState(() => _empWorksHome = v),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: kGraphite900),
                  onPressed: () async {
                    if (_empIdeaCtrl.text.trim().length < 3) {
                      _toast('Cuéntanos primero de qué se trata tu negocio.');
                      return;
                    }
                    try {
                      final r = await http
                          .post(
                            Uri.parse('$_resolvedApi/api/emprende/proposal'),
                            headers: _authHeaders(json: true),
                            body: jsonEncode({
                              'businessIdea': _empIdeaCtrl.text.trim(),
                              'worksFromHome': _empWorksHome,
                              'hasSiiKey': _empHasSiiKey,
                            }),
                          )
                          .timeout(const Duration(seconds: 8));
                      final j = jsonDecode(r.body) as Map<String, dynamic>;
                      if (j['ok'] == true) {
                        if (j['unlocked'] == false) {
                          final tl = j['timeline'] as Map<String, dynamic>?;
                          _toast('Propuesta SII lista (${tl?['daysLabel'] ?? '1 a 3 días hábiles'}). Paga \$100.000 para desbloquearla.');
                        } else {
                          setState(() {
                            _empProposal = j;
                            _empAccepted = false;
                          });
                        }
                      }
                    } catch (_) {
                      _toast('No se pudo conectar para generar la propuesta.');
                    }
                  },
                  child: const Text('Analizar y generar mi propuesta →', style: TextStyle(fontSize: 12.5)),
                ),
              ),
              if (_empProposal != null) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: kMutedBg,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: kCobalt),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _eyebrow('PROPUESTA RECOMENDADA'),
                      const SizedBox(height: 4),
                      Text(
                        _empProposal!['recommendedCategory'].toString(),
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Régimen: ${_empProposal!['recommendedRegime']}',
                        style: const TextStyle(fontSize: 12, color: kGraphite600),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _empProposal!['nextActionMessage'].toString(),
                        style: const TextStyle(fontSize: 12, color: kGraphite800),
                      ),
                      const SizedBox(height: 8),
                      CheckboxListTile(
                        contentPadding: EdgeInsets.zero,
                        controlAffinity: ListTileControlAffinity.leading,
                        value: _empAccepted,
                        onChanged: (v) => setState(() => _empAccepted = v ?? false),
                        title: const Text(
                          'Acepto esta propuesta de Inicio de Actividades (\$100.000)',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
                        ),
                      ),
                      if (!isIOS)
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton(
                            style: FilledButton.styleFrom(backgroundColor: kCobalt),
                            onPressed: !_empAccepted
                                ? null
                                : () async {
                                    try {
                                      final r = await http.post(
                                        Uri.parse('$_resolvedApi/api/services/orders'),
                                        headers: {'Content-Type': 'application/json'},
                                        body: jsonEncode({
                                          'serviceId': 'inicio_actividades_100k',
                                          'priceClp': 100000,
                                          'acceptedProposal': true,
                                          'businessIdea': _empIdeaCtrl.text.trim(),
                                          'applicantRut': _empRutCtrl.text.trim(),
                                          'applicantEmail': _empEmailCtrl.text.trim().isNotEmpty
                                              ? _empEmailCtrl.text.trim()
                                              : (_user?['email'] ?? ''),
                                          'applicantName': _user?['name'] ?? 'Emprendedor',
                                          'hasSiiKey': _empHasSiiKey,
                                          'proposal': _empProposal,
                                        }),
                                      );
                                      final j = jsonDecode(r.body) as Map<String, dynamic>;
                                      if (j['ok'] == true) {
                                        setState(() => _empOrderCode = j['order']['code'].toString());
                                        _toast('Propuesta aceptada (${j['order']['code']}).');
                                      }
                                    } catch (_) {
                                      _toast('No se pudo registrar la orden.');
                                    }
                                  },
                            child: const Text('Aceptar y contratar (\$100.000) →', style: TextStyle(fontSize: 12.5)),
                          ),
                        )
                      else
                        const Text(
                          'La contratación y pago de servicios de gestión se completa en localcheck.cl desde tu navegador web.',
                          style: TextStyle(fontSize: 11.5, color: kGraphite500),
                        ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  /* PAGE 9: ESCALÓN 2 — CARPETA DE PATENTE (1 A 1 EN 346 COMUNAS DE CHILE · $50.000) */
  Widget _buildCarpetaPatentePage(bool isIOS) {
    final reqs = (_carpetaData?['requirements'] as List?) ?? [];

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        _eyebrow('ESCALÓN 2 · 346 COMUNAS DE CHILE'),
        const SizedBox(height: 4),
        const Text(
          'Carpeta de Patente (1 a 1)',
          style: TextStyle(fontSize: 24, fontWeight: FontWeight.w300, letterSpacing: -0.7),
        ),
        const SizedBox(height: 4),
        const Text(
          'Ingresa tu comuna (aunque aún no arriendes local) y el tipo de patente. Obtén la lista 1 a 1 con fuentes oficiales verificadas a diario.',
          style: TextStyle(fontSize: 12.5, color: kGraphite500),
        ),
        const SizedBox(height: 14),
        if (_carpetaOrderCode != null) ...[
          Container(
            padding: const EdgeInsets.all(13),
            decoration: BoxDecoration(
              color: const Color(0xFFECFDF5),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFA7F3D0)),
            ),
            child: Text(
              '✓ Evaluación de Carpeta registrada ($_carpetaOrderCode · \$50.000). La evaluación del domicilio es \$50.000 aparte.',
              style: const TextStyle(fontSize: 12.5, color: Color(0xFF065F46), fontWeight: FontWeight.w500),
            ),
          ),
          const SizedBox(height: 12),
        ],
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              DropdownButtonFormField<String>(
                initialValue: _liveCommunes.any((c) => c['id'] == _carpetaCommuneId) ? _carpetaCommuneId : _liveCommunes.first['id'],
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Comuna (346 comunas de Chile)'),
                items: _liveCommunes
                    .map((c) => DropdownMenuItem(value: c['id'], child: Text(c['name']!, style: const TextStyle(fontSize: 12.5), overflow: TextOverflow.ellipsis)))
                    .toList(),
                onChanged: (v) => setState(() => _carpetaCommuneId = v ?? 'providencia'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _carpetaAddrCtrl,
                decoration: const InputDecoration(
                  labelText: 'Dirección del local (opcional)',
                  hintText: 'Déjalo vacío si aún no arriendas',
                ),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: _carpetaPatentType,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Patente municipal que buscas'),
                items: const [
                  DropdownMenuItem(value: 'comercial', child: Text('Patente Comercial', style: TextStyle(fontSize: 12.5))),
                  DropdownMenuItem(value: 'industrial', child: Text('Patente Industrial / Taller / Bodegaje', style: TextStyle(fontSize: 12.5))),
                  DropdownMenuItem(value: 'profesional', child: Text('Patente Profesional', style: TextStyle(fontSize: 12.5))),
                  DropdownMenuItem(value: 'alcoholes', child: Text('Patente de Alcoholes (Ley 19.925)', style: TextStyle(fontSize: 12.5))),
                  DropdownMenuItem(value: 'mef', child: Text('Microempresa Familiar (Desde Casa)', style: TextStyle(fontSize: 12.5))),
                  DropdownMenuItem(value: 'provisoria', child: Text('Patente Provisoria (1 año)', style: TextStyle(fontSize: 12.5))),
                ],
                onChanged: (v) => setState(() => _carpetaPatentType = v ?? 'comercial'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _carpetaRubroCtrl,
                decoration: const InputDecoration(
                  labelText: 'Rubro o giro comercial',
                  hintText: 'Ej: Cafetería, botillería, taller mecánico, peluquería...',
                ),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: _carpetaApplicantType,
                isExpanded: true,
                decoration: const InputDecoration(labelText: '¿Quién solicita la patente?'),
                items: const [
                  DropdownMenuItem(value: 'persona_natural', child: Text('Persona Natural (RUT personal)', style: TextStyle(fontSize: 12.5))),
                  DropdownMenuItem(value: 'sociedad', child: Text('Sociedad (SpA / EIRL / Ltda.)', style: TextStyle(fontSize: 12.5))),
                ],
                onChanged: (v) => setState(() => _carpetaApplicantType = v ?? 'persona_natural'),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: kGraphite900),
                  onPressed: _carpetaLoading
                      ? null
                      : () async {
                          setState(() => _carpetaLoading = true);
                          try {
                            final r = await http
                                .post(
                                  Uri.parse('$_resolvedApi/api/patent-folder/requirements'),
                                  headers: _authHeaders(json: true),
                                  body: jsonEncode({
                                    'communeId': _carpetaCommuneId,
                                    'address': _carpetaAddrCtrl.text.trim(),
                                    'patentTypeId': _carpetaPatentType,
                                    'customRubro': _carpetaRubroCtrl.text.trim().isNotEmpty ? _carpetaRubroCtrl.text.trim() : 'Cafetería',
                                    'applicantType': _carpetaApplicantType,
                                  }),
                                )
                                .timeout(const Duration(seconds: 8));
                            final j = jsonDecode(r.body) as Map<String, dynamic>;
                            if (j['ok'] == true) {
                              if (j['unlocked'] == false) {
                                final tl = j['timeline'] as Map<String, dynamic>?;
                                _toast(
                                  '${j['totalRequirements']} requisitos detectados (${tl?['daysLabel'] ?? '1 a 2 días hábiles'}). Paga \$50.000 para desbloquear la lista completa.',
                                );
                              } else {
                                setState(() => _carpetaData = j);
                              }
                            }
                          } catch (_) {
                            _toast('No se pudo cargar la carpeta ahora.');
                          } finally {
                            if (mounted) setState(() => _carpetaLoading = false);
                          }
                        },
                  child: Text(_carpetaLoading ? 'Consultando requisitos…' : 'Generar lista exacta 1 a 1 →', style: const TextStyle(fontSize: 12.5)),
                ),
              ),
            ],
          ),
        ),
        if (_carpetaData != null) ...[
          const SizedBox(height: 14),
          Text(
            'Requisitos oficiales (${reqs.length}) para ${_carpetaData!['commune']['name']}',
            style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 8),
          ...reqs.asMap().entries.map((e) {
            final idx = e.key + 1;
            final r = e.value as Map<String, dynamic>;
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: _card(
                padding: const EdgeInsets.all(13),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _eyebrow('#${idx.toString().padLeft(2, '0')} · ${r['category']}'),
                    const SizedBox(height: 4),
                    Text(r['title'].toString(), style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 4),
                    Text(r['plainWhatIsIt'].toString(), style: const TextStyle(fontSize: 12, color: kGraphite600)),
                    const SizedBox(height: 4),
                    Text('Fuente: ${r['legalSource']}', style: const TextStyle(fontSize: 11, color: kCobalt)),
                  ],
                ),
              ),
            );
          }),
          const SizedBox(height: 6),
          _card(
            color: kGraphite900,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('SOLO EVALUACIÓN DE CARPETA · \$50.000', style: TextStyle(fontFamily: 'monospace', fontSize: 9.5, letterSpacing: 1.4, color: Color(0xFF6EE7B7))),
                const SizedBox(height: 6),
                const Text('Auditamos 1 a 1 tus documentos por \$50.000. Evaluación del domicilio: \$50.000 aparte.', style: TextStyle(color: kWhite, fontSize: 13.5, fontWeight: FontWeight.w500)),
                const SizedBox(height: 10),
                if (!isIOS)
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: kWhite, foregroundColor: kGraphite900),
                      onPressed: () async {
                        try {
                          final r = await http.post(
                            Uri.parse('$_resolvedApi/api/services/orders'),
                            headers: {'Content-Type': 'application/json'},
                            body: jsonEncode({
                              'serviceId': 'carpeta_patente_50k',
                              'priceClp': 50000,
                              'acceptedProposal': true,
                              'businessIdea': '${_carpetaData!['patentType']['name']} — ${_carpetaData!['activity']['name']}',
                              'communeName': _carpetaData!['commune']['name'],
                              'address': _carpetaAddrCtrl.text.trim(),
                              'applicantName': _user?['name'] ?? 'Emprendedor',
                              'applicantEmail': _user?['email'] ?? '',
                            }),
                          );
                          final j = jsonDecode(r.body) as Map<String, dynamic>;
                          if (j['ok'] == true) {
                            setState(() => _carpetaOrderCode = j['order']['code'].toString());
                            _toast('Servicio de Carpeta registrado (${j['order']['code']}).');
                          }
                        } catch (_) {
                          _toast('No se pudo registrar.');
                        }
                      },
                      child: const Text('Contratar Evaluación de Carpeta (\$50.000) →', style: TextStyle(fontSize: 12.5)),
                    ),
                  )
                else
                  const Text('Completa la subida de archivos y contratación en localcheck.cl desde tu navegador web.', style: TextStyle(color: Colors.white70, fontSize: 11.5)),
              ],
            ),
          ),
        ],
      ],
    );
  }

  /* PAGE 10: GLOSARIO DETALLADO CON LUPA Y CATEGORÍAS */
  Widget _buildGlosarioPage() {
    final q = _glossarySearchCtrl.text.trim().toLowerCase();
    final filteredCats = _glossaryCats
        .where((c) => _glossaryCatFilter == 'todas' || c['id'] == _glossaryCatFilter)
        .map((c) {
          final terms = ((c['terms'] as List?) ?? [])
              .map((t) => Map<String, dynamic>.from(t as Map))
              .where((t) {
                if (q.isEmpty) return true;
                final hay = '${t['term']} ${t['aka']} ${t['simple']} ${t['example']} ${t['where']} ${c['name']}'.toLowerCase();
                return hay.contains(q);
              })
              .toList();
          return {'cat': c, 'terms': terms};
        })
        .where((entry) => (entry['terms'] as List).isNotEmpty)
        .toList();

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        _eyebrow('VOCABULARIO EN PALABRAS SENCILLAS'),
        const SizedBox(height: 4),
        const Text(
          'Glosario completo',
          style: TextStyle(fontSize: 24, fontWeight: FontWeight.w300, letterSpacing: -0.7),
        ),
        const SizedBox(height: 4),
        const Text(
          'Busca cualquier palabra o sigla que no entiendas (CIP, SEREMI, TE1, MEF, Primera Categoría, etc.).',
          style: TextStyle(fontSize: 12.5, color: kGraphite500),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _glossarySearchCtrl,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            prefixIcon: const Icon(Icons.search_rounded, color: kCobalt, size: 20),
            suffixIcon: _glossarySearchCtrl.text.isNotEmpty
                ? IconButton(
                    icon: const Icon(Icons.close_rounded, size: 18),
                    onPressed: () => setState(() => _glossarySearchCtrl.clear()),
                  )
                : null,
            hintText: 'Buscar palabra o concepto...',
          ),
        ),
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ChoiceChip(
                  selected: _glossaryCatFilter == 'todas',
                  selectedColor: kGraphite900,
                  labelStyle: TextStyle(color: _glossaryCatFilter == 'todas' ? kWhite : kGraphite800, fontSize: 11.5),
                  label: const Text('Todas'),
                  onSelected: (_) => setState(() => _glossaryCatFilter = 'todas'),
                ),
              ),
              ..._glossaryCats.map((c) {
                final sel = _glossaryCatFilter == c['id'];
                return Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    selected: sel,
                    selectedColor: kGraphite900,
                    labelStyle: TextStyle(color: sel ? kWhite : kGraphite800, fontSize: 11.5),
                    label: Text(c['name'].toString()),
                    onSelected: (_) => setState(() => _glossaryCatFilter = c['id'].toString()),
                  ),
                );
              }),
            ],
          ),
        ),
        const SizedBox(height: 14),
        if (filteredCats.isEmpty)
          _card(
            child: const Text(
              'No encontramos ese concepto. Prueba con palabras como CIP, patente, SEREMI, SII, MEF o arriendo.',
              style: TextStyle(fontSize: 12.5, color: kGraphite500),
            ),
          )
        else
          ...filteredCats.map((entry) {
            final cat = entry['cat'] as Map<String, dynamic>;
            final terms = entry['terms'] as List<Map<String, dynamic>>;
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: 6, bottom: 8),
                  child: Text(cat['name'].toString(), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: kGraphite900)),
                ),
                ...terms.map(
                  (t) => Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: _card(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t['term'].toString(), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                          const SizedBox(height: 2),
                          Text(
                            t['aka'].toString().toUpperCase(),
                            style: const TextStyle(fontFamily: 'monospace', fontSize: 9.5, letterSpacing: 0.9, color: kCobalt),
                          ),
                          const SizedBox(height: 6),
                          Text(t['simple'].toString(), style: const TextStyle(fontSize: 12.5, color: kGraphite800, height: 1.45)),
                          const SizedBox(height: 8),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(9),
                            decoration: BoxDecoration(color: kMutedBg, borderRadius: BorderRadius.circular(8), border: Border.all(color: kBorder)),
                            child: Text(
                              'Ejemplo: ${t['example']}\nDónde: ${t['where']}',
                              style: const TextStyle(fontSize: 11.5, color: kGraphite600, height: 1.4),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            );
          }),
      ],
    );
  }
}

const List<Map<String, dynamic>> _defaultGlossaryCats = [
  {
    'id': 'urbanismo_dom',
    'name': 'Local y Municipalidad (DOM)',
    'terms': [
      {
        'term': 'CIP (Certificado de Informaciones Previas)',
        'aka': 'Uso de suelo municipal',
        'simple': 'Es el documento oficial de la municipalidad que dice qué negocios están permitidos o prohibidos en esa dirección.',
        'example': 'Pides el CIP antes de arrendar una cafetería para confirmar que la zona lo permite.',
        'where': 'Dirección de Obras Municipales (DOM) con el Rol SII.',
      },
      {
        'term': 'Recepción Definitiva de Obras',
        'aka': 'Recepción final municipal',
        'simple': 'Certificado que prueba que el local fue construido legalmente con destino comercial aprobado.',
        'example': 'Si el local tiene ampliaciones sin permiso, faltará regularizar la Recepción Definitiva.',
        'where': 'Archivo DOM de la comuna.',
      },
    ],
  },
  {
    'id': 'sii_empresa',
    'name': 'SII y Patentes',
    'terms': [
      {
        'term': 'Inicio de Actividades (SII)',
        'aka': 'Inscripción tributaria',
        'simple': 'Aviso oficial al SII de que comienzas a trabajar en tu rubro para poder emitir boletas o facturas y pedir patente.',
        'example': 'En el Escalón 3 analizamos tu categoría y lo tramitamos por ti.',
        'where': 'Portal Mi SII (www.sii.cl).',
      },
      {
        'term': 'Microempresa Familiar (MEF — Ley 19.749)',
        'aka': 'Patente desde tu casa',
        'simple': 'Permite sacar patente municipal simplificada desde tu propia vivienda si el negocio es inofensivo.',
        'example': 'Ideal para pastelería artesanal o tienda online desde casa.',
        'where': 'Municipalidad y SII.',
      },
    ],
  },
];

const List<Map<String, String>> _communesList = [
  {'id': 'alhue', 'name': 'Alhué'},
  {'id': 'buin', 'name': 'Buin'},
  {'id': 'calera_de_tango', 'name': 'Calera de Tango'},
  {'id': 'cerrillos', 'name': 'Cerrillos'},
  {'id': 'cerro_navia', 'name': 'Cerro Navia'},
  {'id': 'colina', 'name': 'Colina'},
  {'id': 'conchali', 'name': 'Conchalí'},
  {'id': 'curacavi', 'name': 'Curacaví'},
  {'id': 'el_bosque', 'name': 'El Bosque'},
  {'id': 'el_monte', 'name': 'El Monte'},
  {'id': 'estacion_central', 'name': 'Estación Central'},
  {'id': 'huechuraba', 'name': 'Huechuraba'},
  {'id': 'independencia', 'name': 'Independencia'},
  {'id': 'isla_de_maipo', 'name': 'Isla de Maipo'},
  {'id': 'la_cisterna', 'name': 'La Cisterna'},
  {'id': 'la_florida', 'name': 'La Florida'},
  {'id': 'la_granja', 'name': 'La Granja'},
  {'id': 'la_pintana', 'name': 'La Pintana'},
  {'id': 'la_reina', 'name': 'La Reina'},
  {'id': 'lampa', 'name': 'Lampa'},
  {'id': 'las_condes', 'name': 'Las Condes'},
  {'id': 'lo_barnechea', 'name': 'Lo Barnechea'},
  {'id': 'lo_espejo', 'name': 'Lo Espejo'},
  {'id': 'lo_prado', 'name': 'Lo Prado'},
  {'id': 'macul', 'name': 'Macul'},
  {'id': 'maipu', 'name': 'Maipú'},
  {'id': 'maria_pinto', 'name': 'María Pinto'},
  {'id': 'melipilla', 'name': 'Melipilla'},
  {'id': 'nunoa', 'name': 'Ñuñoa'},
  {'id': 'padre_hurtado', 'name': 'Padre Hurtado'},
  {'id': 'paine', 'name': 'Paine'},
  {'id': 'pedro_aguirre_cerda', 'name': 'Pedro Aguirre Cerda'},
  {'id': 'penaflor', 'name': 'Peñaflor'},
  {'id': 'penalolen', 'name': 'Peñalolén'},
  {'id': 'pirque', 'name': 'Pirque'},
  {'id': 'providencia', 'name': 'Providencia'},
  {'id': 'pudahuel', 'name': 'Pudahuel'},
  {'id': 'puente_alto', 'name': 'Puente Alto'},
  {'id': 'quilicura', 'name': 'Quilicura'},
  {'id': 'quinta_normal', 'name': 'Quinta Normal'},
  {'id': 'recoleta', 'name': 'Recoleta'},
  {'id': 'renca', 'name': 'Renca'},
  {'id': 'san_bernardo', 'name': 'San Bernardo'},
  {'id': 'san_joaquin', 'name': 'San Joaquín'},
  {'id': 'san_jose_de_maipo', 'name': 'San José de Maipo'},
  {'id': 'san_miguel', 'name': 'San Miguel'},
  {'id': 'san_pedro', 'name': 'San Pedro'},
  {'id': 'san_ramon', 'name': 'San Ramón'},
  {'id': 'santiago', 'name': 'Santiago'},
  {'id': 'talagante', 'name': 'Talagante'},
  {'id': 'tiltil', 'name': 'Tiltil'},
  {'id': 'vitacura', 'name': 'Vitacura'},
];

const List<Map<String, String>> _allActivities = [
  {'id': 'cafeteria', 'catId': 'gastronomia', 'cat': 'Gastronomía', 'name': 'Cafetería o salón de té', 'desc': 'Café, pastelería y alimentos livianos.'},
  {'id': 'restaurante', 'catId': 'gastronomia', 'cat': 'Gastronomía', 'name': 'Restaurante comercial', 'desc': 'Cocina caliente con extracción y salón.'},
  {'id': 'comida_al_paso', 'catId': 'gastronomia', 'cat': 'Gastronomía', 'name': 'Local de comida al paso / delivery', 'desc': 'Retiro inmediato o reparto.'},
  {'id': 'panaderia_pasteleria', 'catId': 'gastronomia', 'cat': 'Gastronomía', 'name': 'Panadería o pastelería comercial', 'desc': 'Horneado y venta directa.'},
  {'id': 'consulta_medica', 'catId': 'salud', 'cat': 'Salud', 'name': 'Consulta médica o psicológica', 'desc': 'Atención ambulatoria sin procedimientos.'},
  {'id': 'clinica_dental', 'catId': 'salud', 'cat': 'Salud', 'name': 'Consulta o clínica odontológica', 'desc': 'Boxes dentales y sala de procedimientos.'},
  {'id': 'centro_medico', 'catId': 'salud', 'cat': 'Salud', 'name': 'Centro médico o toma de muestras', 'desc': 'Especialidades ambulatorias y REAS.'},
  {'id': 'farmacia', 'catId': 'salud', 'cat': 'Salud', 'name': 'Farmacia comercial', 'desc': 'Dispensación bajo autorización ISP.'},
  {'id': 'tienda_comercial', 'catId': 'comercio', 'cat': 'Comercio', 'name': 'Tienda minorista o vestuario', 'desc': 'Venta directa de bienes no perecibles.'},
  {'id': 'minimarket', 'catId': 'comercio', 'cat': 'Comercio', 'name': 'Minimarket o almacén', 'desc': 'Abarrotes, bebidas y refrigerados.'},
  {'id': 'mercado_gourmet', 'catId': 'comercio', 'cat': 'Comercio', 'name': 'Tienda gourmet y congelados', 'desc': 'Productos refrigerados y congelados.'},
  {'id': 'libreria_papeleria', 'catId': 'comercio', 'cat': 'Comercio', 'name': 'Librería o papelería', 'desc': 'Libros, artículos técnicos y regalos.'},
  {'id': 'showroom_comercial', 'catId': 'comercio', 'cat': 'Comercio', 'name': 'Showroom o sala de ventas', 'desc': 'Exhibición comercial a clientes.'},
  {'id': 'oficina_atencion', 'catId': 'servicios', 'cat': 'Servicios', 'name': 'Oficina con atención de público', 'desc': 'Servicios comerciales o profesionales.'},
  {'id': 'peluqueria_estetica', 'catId': 'servicios', 'cat': 'Servicios', 'name': 'Peluquería, barbería o estética', 'desc': 'Cuidado capilar y cosmético.'},
  {'id': 'estudio_entrenamiento', 'catId': 'servicios', 'cat': 'Servicios', 'name': 'Estudio de pilates o entrenamiento', 'desc': 'Actividad física en grupos acotados.'},
  {'id': 'veterinaria_petshop', 'catId': 'servicios', 'cat': 'Servicios', 'name': 'Consulta veterinaria y pet shop', 'desc': 'Atención primaria de mascotas.'},
];

class _Hero3DIsometricPainter extends CustomPainter {
  final double progress;
  final int layerIdx;

  _Hero3DIsometricPainter({required this.progress, required this.layerIdx});

  Offset _iso(double x, double y, double z, double cx, double cy, double sc, double yaw) {
    final cosY = math.cos(yaw);
    final sinY = math.sin(yaw);
    final rx = x * cosY - z * sinY;
    final rz = x * sinY + z * cosY;
    return Offset(cx + rx * sc, cy + (rz * 0.46 - y) * sc);
  }

  void _drawPrism(
    Canvas canvas,
    double cx,
    double cy,
    double sc,
    double yaw,
    double bx,
    double bz,
    double w,
    double d,
    double h,
    double baseY,
    Color front,
    Color side,
    Color top,
    Color edge,
  ) {
    Offset p(double dx, double dy, double dz) => _iso(bx + dx, baseY + dy, bz + dz, cx, cy, sc, yaw);
    final b1 = p(w / 2, 0, -d / 2);
    final b2 = p(w / 2, 0, d / 2);
    final b3 = p(-w / 2, 0, d / 2);
    final t0 = p(-w / 2, h, -d / 2);
    final t1 = p(w / 2, h, -d / 2);
    final t2 = p(w / 2, h, d / 2);
    final t3 = p(-w / 2, h, d / 2);

    void poly(List<Offset> pts, Color fill) {
      final path = Path()..moveTo(pts.first.dx, pts.first.dy);
      for (int i = 1; i < pts.length; i++) {
        path.lineTo(pts[i].dx, pts[i].dy);
      }
      path.close();
      canvas.drawPath(path, Paint()..color = fill);
      canvas.drawPath(
        path,
        Paint()
          ..color = edge
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.9,
      );
    }

    poly([b3, b2, t2, t3], front);
    poly([b2, b1, t1, t2], side);
    poly([t0, t1, t2, t3], top);
  }

  @override
  void paint(Canvas canvas, Size size) {
    final t = progress * math.pi * 2;
    final cx = size.width * 0.5;
    final cy = size.height * 0.68;
    final sc = math.min(size.width, size.height) * 0.25;
    final yaw = 0.64 + math.sin(t) * 0.16;

    // Ground parcel blueprint grid
    final gridPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.11)
      ..strokeWidth = 0.75;
    for (int g = -2; g <= 2; g++) {
      canvas.drawLine(
        _iso(g * 0.9, 0, -1.8, cx, cy, sc, yaw),
        _iso(g * 0.9, 0, 1.8, cx, cy, sc, yaw),
        gridPaint,
      );
      canvas.drawLine(
        _iso(-1.8, 0, g * 0.9, cx, cy, sc, yaw),
        _iso(1.8, 0, g * 0.9, cx, cy, sc, yaw),
        gridPaint,
      );
    }

    // Orbiting cobalt zoning ring
    final ringPath = Path();
    final r = 1.52 + math.sin(t * 2) * 0.08;
    for (int i = 0; i <= 40; i++) {
      final a = (i / 40) * math.pi * 2;
      final pt = _iso(math.cos(a) * r, 0.02, math.sin(a) * r, cx, cy, sc, yaw);
      if (i == 0) {
        ringPath.moveTo(pt.dx, pt.dy);
      } else {
        ringPath.lineTo(pt.dx, pt.dy);
      }
    }
    canvas.drawPath(
      ringPath,
      Paint()
        ..color = kCobaltLight.withValues(alpha: 0.45)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2,
    );

    // Surrounding graphite blocks
    _drawPrism(canvas, cx, cy, sc, yaw, -1.45, -0.8, 0.72, 0.72, 0.55, 0, const Color(0xAA27272A), const Color(0xCC18181B), const Color(0xBB3F3F46), Colors.white12);
    _drawPrism(canvas, cx, cy, sc, yaw, 1.45, -0.75, 0.68, 0.72, 0.76, 0, const Color(0xAA27272A), const Color(0xCC18181B), const Color(0xBB3F3F46), Colors.white12);

    // Main commercial glass-graphite building
    final breathe = math.sin(t * 2) * 0.06;
    final towerH = 1.35 + layerIdx * 0.16 + breathe;
    _drawPrism(canvas, cx, cy, sc, yaw, 0, 0, 1.05, 1.05, 0.48, 0, const Color(0xDD1E293B), const Color(0xEE0F172A), const Color(0xDD334155), Colors.white24);
    _drawPrism(
      canvas,
      cx,
      cy,
      sc,
      yaw,
      0,
      0,
      0.86,
      0.86,
      towerH,
      0.5,
      kCobalt.withValues(alpha: 0.4),
      const Color(0xCC0F172A),
      kCobaltLight.withValues(alpha: 0.55),
      const Color(0xAA93C5FD),
    );

    // Floating emerald verification cap
    final capY = 0.5 + towerH + 0.22 + math.sin(t * 2 + 0.8) * 0.06;
    _drawPrism(
      canvas,
      cx,
      cy,
      sc,
      yaw,
      0,
      0,
      0.72,
      0.72,
      0.11,
      capY,
      kEmeraldBright.withValues(alpha: 0.55),
      kEmerald.withValues(alpha: 0.75),
      const Color(0xAA6EE7B7),
      const Color(0xDDA7F3D0),
    );
  }

  @override
  bool shouldRepaint(covariant _Hero3DIsometricPainter old) =>
      old.progress != progress || old.layerIdx != layerIdx;
}
