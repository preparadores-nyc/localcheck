import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';
import 'package:url_launcher/url_launcher.dart';

import 'screens/address_check_screen.dart';
import 'screens/home_portal_screen.dart';
import 'screens/my_reports_screen.dart';
import 'screens/notifications_screen.dart';
import 'screens/other_tools_screens.dart';
import 'screens/patent_advisor_screen.dart';
import 'services/localcheck_api.dart';
import 'theme/localcheck_theme.dart';
import 'widgets/splash_3d_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const LocalCheckApp());
}

class LocalCheckApp extends StatelessWidget {
  final Locale? previewLocale;
  final TransitionBuilder? previewBuilder;
  final bool showSplash;

  const LocalCheckApp({
    super.key,
    this.previewLocale,
    this.previewBuilder,
    this.showSplash = true,
  });

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'LOCALCHECK',
      debugShowCheckedModeBanner: false,
      locale: previewLocale,
      builder: previewBuilder,
      theme: buildLocalCheckTheme(),
      home: LocalCheckWorkspaceShell(showSplash: showSplash),
    );
  }
}

class LocalCheckWorkspaceShell extends StatefulWidget {
  final bool showSplash;

  const LocalCheckWorkspaceShell({super.key, this.showSplash = true});

  @override
  State<LocalCheckWorkspaceShell> createState() => _LocalCheckWorkspaceShellState();
}

class _LocalCheckWorkspaceShellState extends State<LocalCheckWorkspaceShell> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final LocalCheckApi _api = LocalCheckApi();

  // Primary tabs (0..3 in Bottom NavigationBar) + Secondary Drawer sections (4..8)
  // 0 Inicio | 1 Dirección | 2 Patente | 3 Mis Informes
  // 4 Inicio SII | 5 Planes | 6 Glosario | 7 Mi Cuenta | 8 Panel Admin
  int _sectionIndex = 0;

  Map<String, dynamic>? _user;
  List<Map<String, dynamic>> _communes = [];
  List<Map<String, dynamic>> _patentTypes = [];
  List<Map<String, dynamic>> _activities = [];
  List<Map<String, dynamic>> _plans = [];
  List<Map<String, dynamic>> _glossary = [];
  int _readyReportsCount = 0;
  int _unreadNotifCount = 0;
  late bool _splashDone;

  GoogleSignIn? _googleSignIn;

  @override
  void initState() {
    super.initState();
    _splashDone = !widget.showSplash;
    _initSessionAndBootstrap();
  }

  Future<void> _initSessionAndBootstrap() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedToken = prefs.getString('localcheck_auth_token');
      if (savedToken != null && savedToken.isNotEmpty) {
        _api.authToken = savedToken;
        final me = await _api.fetchMe();
        if (me['ok'] == true && me['user'] != null && mounted) {
          setState(() => _user = me['user'] as Map<String, dynamic>);
        }
      }
    } catch (_) {}

    try {
      final boot = await _api.fetchBootstrap();
      if (boot['ok'] == true && mounted) {
        final cats = ((boot['categories'] as List?) ?? []).cast<Map<String, dynamic>>();
        final acts = <Map<String, dynamic>>[];
        for (final c in cats) {
          for (final a in ((c['activities'] as List?) ?? [])) {
            acts.add(Map<String, dynamic>.from(a as Map));
          }
        }
        setState(() {
          _communes = ((boot['communes'] as List?) ?? []).cast<Map<String, dynamic>>();
          _patentTypes = ((boot['patentTypes'] as List?) ?? []).cast<Map<String, dynamic>>();
          _plans = ((boot['pricingPlans'] as List?) ?? []).cast<Map<String, dynamic>>();
          _glossary = ((boot['glossary'] as List?) ?? []).cast<Map<String, dynamic>>();
          _activities = acts;
        });
      }
    } catch (_) {}

    await _refreshReportsCount();
    await _refreshNotifCount();
    if (_user != null) {
      try {
        await _api.fetchAccountWorkspace();
      } catch (_) {}
    }
  }

  Future<void> _refreshNotifCount() async {
    try {
      final out = await _api.fetchNotifications();
      if (out['ok'] == true && mounted) {
        setState(() => _unreadNotifCount = (out['unreadCount'] as num?)?.toInt() ?? 0);
      }
    } catch (_) {}
  }

  Future<void> _refreshReportsCount() async {
    if (_user == null) return;
    try {
      final out = await _api.fetchMyReports();
      if (out['ok'] == true && mounted) {
        final list = ((out['reports'] as List?) ?? []).cast<Map<String, dynamic>>();
        setState(() {
          _readyReportsCount = list.where((r) => r['finalReport']?['status'] == 'LISTO').length;
        });
      }
    } catch (_) {}
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _saveAuth(Map<String, dynamic> user, String token) async {
    _api.authToken = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('localcheck_auth_token', token);
    if (mounted) {
      setState(() => _user = user);
      _snack('Sesión iniciada como ${user['name'] ?? user['email']}');
    }
    await _refreshReportsCount();
    await _refreshNotifCount();
    try {
      await _api.fetchAccountWorkspace();
    } catch (_) {}
  }

  Future<void> _handleGoogleSignIn() async {
    try {
      _googleSignIn ??= GoogleSignIn(
        clientId: kIsWeb ? kGoogleWebClientId : null,
        scopes: const ['email', 'profile'],
      );
      final account = await _googleSignIn!.signIn();
      if (account == null) return;
      final auth = await account.authentication;
      final out = await _api.loginGoogle(idToken: auth.idToken, accessToken: auth.accessToken);
      if (out['ok'] == true) {
        await _saveAuth(out['user'] as Map<String, dynamic>, out['token'] as String);
      } else {
        _snack((out['error'] as String?) ?? 'No se pudo iniciar con Google.');
      }
    } catch (e) {
      _snack('Error Google Sign-In: $e');
    }
  }

  Future<void> _handleAppleSignIn() async {
    try {
      final cred = await SignInWithApple.getAppleIDCredential(
        scopes: [AppleIDAuthorizationScopes.email, AppleIDAuthorizationScopes.fullName],
      );
      if (cred.identityToken == null) return;
      final out = await _api.loginApple(
        identityToken: cred.identityToken!,
        email: cred.email,
        givenName: cred.givenName,
        familyName: cred.familyName,
      );
      if (out['ok'] == true) {
        await _saveAuth(out['user'] as Map<String, dynamic>, out['token'] as String);
      }
    } catch (e) {
      _snack('Apple Sign-In disponible en iPhone o navegador compatible.');
    }
  }

  Future<void> _handleEmailAuth(String email, String password, bool isRegister, String name) async {
    try {
      final out = isRegister
          ? await _api.registerEmail(name, email, password)
          : await _api.loginEmail(email, password);
      if (out['ok'] == true) {
        await _saveAuth(out['user'] as Map<String, dynamic>, out['token'] as String);
      } else {
        _snack((out['error'] as String?) ?? 'Revisa tus datos de acceso.');
      }
    } catch (e) {
      _snack('No se pudo conectar al servidor.');
    }
  }

  Future<void> _logout() async {
    _api.authToken = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('localcheck_auth_token');
    if (mounted) {
      setState(() {
        _user = null;
        _readyReportsCount = 0;
      });
      _snack('Sesión cerrada.');
    }
  }

  Future<void> _deleteAccount() async {
    try {
      await _api.deleteAccount();
      await _logout();
      _snack('Cuenta eliminada permanentemente.');
    } catch (_) {
      _snack('No se pudo eliminar la cuenta ahora.');
    }
  }

  void _goTo(int idx) {
    Navigator.of(context).maybePop();
    setState(() => _sectionIndex = idx);
  }

  Widget _buildBody() {
    switch (_sectionIndex) {
      case 0:
        return HomePortalScreen(
          user: _user,
          readyReportsCount: _readyReportsCount,
          onChooseAddress: () => setState(() => _sectionIndex = 1),
          onChoosePatent: () => setState(() => _sectionIndex = 2),
          onOpenReports: () => setState(() => _sectionIndex = 3),
          onOpenPlans: () => setState(() => _sectionIndex = 5),
        );
      case 1:
        return AddressCheckScreen(
          api: _api,
          communes: _communes,
          activities: _activities,
          user: _user,
          onOrderCreated: _refreshReportsCount,
          onOpenReports: () => setState(() => _sectionIndex = 3),
          onRequestSignIn: () => setState(() => _sectionIndex = 7),
        );
      case 2:
        return PatentAdvisorScreen(
          api: _api,
          communes: _communes,
          patentTypes: _patentTypes,
          activities: _activities,
          user: _user,
          onOrderCreated: _refreshReportsCount,
          onGoToAddress: () => setState(() => _sectionIndex = 1),
          onRequestSignIn: () => setState(() => _sectionIndex = 7),
        );
      case 3:
        return MyReportsScreen(api: _api, user: _user);
      case 4:
        return EmprendeSiiScreen(api: _api, user: _user);
      case 5:
        return PlansServicesScreen(
          api: _api,
          user: _user,
          plans: _plans,
          onOrderCreated: _refreshReportsCount,
          onOpenReports: () => setState(() => _sectionIndex = 3),
          onSelectPlan: (planId) {
            if (planId == 'carpeta_patente_50k') {
              setState(() => _sectionIndex = 2);
            } else if (planId == 'inicio_actividades_100k') {
              setState(() => _sectionIndex = 4);
            } else {
              setState(() => _sectionIndex = 1);
            }
          },
        );
      case 6:
        return GlossaryScreen(categories: _glossary);
      case 7:
        return AccountScreen(
          user: _user,
          onGoogleSignIn: _handleGoogleSignIn,
          onAppleSignIn: _handleAppleSignIn,
          onEmailAuth: _handleEmailAuth,
          onLogout: _logout,
          onDeleteAccount: _deleteAccount,
        );
      case 8:
        return AdminOpsScreen(api: _api);
      case 9:
        return NotificationsScreen(
          api: _api,
          user: _user,
          onCountChanged: _refreshNotifCount,
          onNavigateSection: (sec) {
            final map = {
              'resumen': 0,
              'nueva': 1,
              'carpeta': 2,
              'informes': 3,
              'emprende': 4,
              'suscripcion': 5,
              'glosario': 6,
            };
            setState(() => _sectionIndex = map[sec] ?? 3);
          },
        );
      default:
        return HomePortalScreen(
          user: _user,
          readyReportsCount: _readyReportsCount,
          onChooseAddress: () => setState(() => _sectionIndex = 1),
          onChoosePatent: () => setState(() => _sectionIndex = 2),
          onOpenReports: () => setState(() => _sectionIndex = 3),
          onOpenPlans: () => setState(() => _sectionIndex = 5),
        );
    }
  }

  Widget _drawerItem(int idx, IconData icon, String label) {
    final active = _sectionIndex == idx;
    return ListTile(
      dense: true,
      selected: active,
      selectedTileColor: kCobaltSoft,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      leading: Icon(icon, size: 20, color: active ? kCobalt : kGraphite700),
      title: Text(
        label,
        style: TextStyle(
          fontSize: 14,
          fontWeight: active ? FontWeight.w700 : FontWeight.w500,
          color: active ? kCobalt : kGraphite900,
        ),
      ),
      onTap: () => _goTo(idx),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isAdmin = _user?['unlimitedFreeAccess'] == true;
    final bottomIdx = _sectionIndex <= 3 ? _sectionIndex : 0;

    final scaffold = Scaffold(
      key: _scaffoldKey,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.menu_rounded),
          tooltip: 'Menú lateral',
          onPressed: () => _scaffoldKey.currentState?.openDrawer(),
        ),
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            ClipOval(
              child: Image.asset(
                'assets/localcheck_logo_round.png',
                width: 30,
                height: 30,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => const Icon(Icons.verified_rounded, size: 26),
              ),
            ),
            const SizedBox(width: 9),
            const Text(
              'LOCALCHECK',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, letterSpacing: 1.8),
            ),
          ],
        ),
        actions: [
          Stack(
            children: [
              IconButton(
                tooltip: 'Notificaciones',
                icon: const Icon(Icons.notifications_outlined, color: kGraphite700),
                onPressed: () => setState(() => _sectionIndex = 9),
              ),
              if (_unreadNotifCount > 0)
                Positioned(
                  right: 6,
                  top: 6,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                    decoration: BoxDecoration(color: kRose, borderRadius: BorderRadius.circular(999)),
                    child: Text(
                      _unreadNotifCount > 9 ? '9+' : '$_unreadNotifCount',
                      style: const TextStyle(color: kWhite, fontSize: 10, fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
            ],
          ),
          IconButton(
            tooltip: 'Mi cuenta',
            icon: Icon(
              _user != null ? Icons.account_circle_rounded : Icons.login_rounded,
              color: _user != null ? kCobalt : kGraphite700,
            ),
            onPressed: () => setState(() => _sectionIndex = 7),
          ),
        ],
      ),
      drawer: Drawer(
        backgroundColor: kWhite,
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 14, 18, 12),
                child: Row(
                  children: [
                    ClipOval(
                      child: Image.asset(
                        'assets/localcheck_logo_round.png',
                        width: 36,
                        height: 36,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => const Icon(Icons.verified_rounded),
                      ),
                    ),
                    const SizedBox(width: 10),
                    const Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('LOCALCHECK', style: TextStyle(fontWeight: FontWeight.w800, letterSpacing: 1.6)),
                        Text('346 Comunas de Chile', style: TextStyle(fontSize: 11.5, color: kGraphite500)),
                      ],
                    ),
                  ],
                ),
              ),
              const Divider(),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  children: [
                    const Padding(
                      padding: EdgeInsets.fromLTRB(10, 6, 10, 6),
                      child: Text('PRINCIPAL', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: kGraphite500, letterSpacing: 1.4)),
                    ),
                    _drawerItem(0, Icons.home_rounded, 'Inicio'),
                    _drawerItem(1, Icons.location_on_rounded, 'Revisar Dirección'),
                    _drawerItem(2, Icons.fact_check_rounded, 'Asesoría de Patente'),
                    _drawerItem(3, Icons.description_rounded, 'Mis Informes'),
                    _drawerItem(9, Icons.notifications_rounded, _unreadNotifCount > 0 ? 'Notificaciones ($_unreadNotifCount)' : 'Notificaciones'),
                    const Padding(
                      padding: EdgeInsets.fromLTRB(10, 14, 10, 6),
                      child: Text('OTRAS SECCIONES', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: kGraphite500, letterSpacing: 1.4)),
                    ),
                    _drawerItem(4, Icons.auto_awesome_rounded, 'Inicio de Actividades SII'),
                    _drawerItem(5, Icons.workspace_premium_rounded, 'Planes y Servicios'),
                    _drawerItem(6, Icons.menu_book_rounded, 'Glosario'),
                    _drawerItem(7, Icons.person_outline_rounded, 'Mi Cuenta'),
                    if (isAdmin) ...[
                      const Padding(
                        padding: EdgeInsets.fromLTRB(10, 14, 10, 6),
                        child: Text('ADMINISTRACIÓN', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: kEmerald, letterSpacing: 1.4)),
                      ),
                      _drawerItem(8, Icons.admin_panel_settings_rounded, 'Panel Admin'),
                    ],
                  ],
                ),
              ),
              const Divider(),
              // BOTÓN DIRECTO WHATSAPP + FALLBACK CORREO EN BARRA LATERAL
              Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(backgroundColor: kEmerald),
                        onPressed: () => launchUrl(Uri.parse(kWhatsappUrl), mode: LaunchMode.externalApplication),
                        icon: const Icon(Icons.chat_rounded, size: 18),
                        label: const Text('WhatsApp directo'),
                      ),
                    ),
                    const SizedBox(height: 6),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        onPressed: () => launchUrl(
                          Uri.parse('mailto:$kAdminEmail?subject=Consulta%20LOCALCHECK'),
                          mode: LaunchMode.externalApplication,
                        ),
                        icon: const Icon(Icons.mail_outline_rounded, size: 16),
                        label: const Text(kAdminEmail, style: TextStyle(fontSize: 12)),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      body: _buildBody(),
      bottomNavigationBar: NavigationBar(
        selectedIndex: bottomIdx,
        onDestinationSelected: (i) => setState(() => _sectionIndex = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded), label: 'Inicio'),
          NavigationDestination(icon: Icon(Icons.location_on_outlined), selectedIcon: Icon(Icons.location_on_rounded), label: 'Dirección'),
          NavigationDestination(icon: Icon(Icons.fact_check_outlined), selectedIcon: Icon(Icons.fact_check_rounded), label: 'Patente'),
          NavigationDestination(icon: Icon(Icons.description_outlined), selectedIcon: Icon(Icons.description_rounded), label: 'Informes'),
        ],
      ),
    );

    if (_splashDone) return scaffold;

    return Stack(
      children: [
        scaffold,
        Positioned.fill(
          child: Splash3DOverlay(
            onFinished: () {
              if (mounted) setState(() => _splashDone = true);
            },
          ),
        ),
      ],
    );
  }
}
