import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

const String kDefaultWebOrigin = String.fromEnvironment(
  'LOCALCHECK_API_URL',
  defaultValue: 'https://localcheck-production.up.railway.app',
);

const Color kObsidian = Color(0xFF0B0B0A);
const Color kObsidianSoft = Color(0xFF171714);
const Color kGold = Color(0xFFFFD000);
const Color kGoldDeep = Color(0xFFD9AE00);
const Color kIvoryBg = Color(0xFFF7F6F1);

const String kClientDisclaimer =
    'Guía orientativa previa: ordena los documentos y permisos habituales en Chile según los datos que ingresas. Confirma siempre los certificados finales directamente en la municipalidad.';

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
        colorScheme: ColorScheme.fromSeed(
          seedColor: kGold,
          primary: kObsidian,
          secondary: kGoldDeep,
          surface: Colors.white,
        ),
        scaffoldBackgroundColor: kIvoryBg,
        appBarTheme: const AppBarTheme(
          backgroundColor: kObsidian,
          foregroundColor: Colors.white,
          elevation: 0,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: Colors.white,
          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFFD5D2C8)),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFFD5D2C8)),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: kObsidian, width: 1.6),
          ),
        ),
      ),
      home: const LocalCheckHomeShell(),
    );
  }
}

class LocalCheckHomeShell extends StatefulWidget {
  const LocalCheckHomeShell({super.key});

  @override
  State<LocalCheckHomeShell> createState() => _LocalCheckHomeShellState();
}

class _LocalCheckHomeShellState extends State<LocalCheckHomeShell> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  int _sectionIndex = 0;

  // Clean real user data stored only on device — ZERO fictitious seed properties
  List<Map<String, dynamic>> _savedProperties = [];
  Map<String, String> _profileBrand = {
    'agencyName': '',
    'brokerName': '',
    'phone': '',
    'email': '',
  };

  // Step 1: Evaluator Form State (clean inputs, no fake addresses)
  String _selectedCommuneId = 'providencia';
  final TextEditingController _addressCtrl = TextEditingController();
  final TextEditingController _areaCtrl = TextEditingController();
  final TextEditingController _rolCtrl = TextEditingController();
  final Set<String> _selectedActivities = {'cafeteria'};
  String _cipStatus = 'no_aportado';
  String _recepcionStatus = 'no_comprobada';
  String _copropiedadStatus = 'no_revisado';
  String _ductoStatus = 'por_verificar';
  String _accesibilidadStatus = 'por_verificar';
  bool _isPatrimonial = false;
  Map<String, dynamic>? _currentResult;

  // Step 3: Comparator State (2 clean empty rows initially)
  String _cmpActivityId = 'cafeteria';
  List<Map<String, String>> _cmpRows = [
    {'address': '', 'communeId': 'providencia', 'cipStatus': 'no_aportado', 'rentUf': '', 'capexUf': ''},
    {'address': '', 'communeId': 'las_condes', 'cipStatus': 'no_aportado', 'rentUf': '', 'capexUf': ''},
  ];
  List<Map<String, dynamic>> _cmpRanked = [];

  // Step 4: Custom report profile controllers
  final TextEditingController _agencyCtrl = TextEditingController();
  final TextEditingController _brokerCtrl = TextEditingController();
  final TextEditingController _phoneCtrl = TextEditingController();
  final TextEditingController _emailCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _loadSavedDeviceData();
  }

  @override
  void dispose() {
    _addressCtrl.dispose();
    _areaCtrl.dispose();
    _rolCtrl.dispose();
    _agencyCtrl.dispose();
    _brokerCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadSavedDeviceData() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final rawProps = prefs.getString('lc_saved_props_v2');
      if (rawProps != null && rawProps.isNotEmpty) {
        final decoded = jsonDecode(rawProps) as List;
        setState(() {
          _savedProperties = decoded.map((e) => Map<String, dynamic>.from(e as Map)).toList();
        });
      }
      final rawBrand = prefs.getString('lc_profile_brand_v2');
      if (rawBrand != null && rawBrand.isNotEmpty) {
        final b = Map<String, String>.from(jsonDecode(rawBrand) as Map);
        setState(() {
          _profileBrand = b;
          _agencyCtrl.text = b['agencyName'] ?? '';
          _brokerCtrl.text = b['brokerName'] ?? '';
          _phoneCtrl.text = b['phone'] ?? '';
          _emailCtrl.text = b['email'] ?? '';
        });
      }
    } catch (_) {}
  }

  Future<void> _persistProperties() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('lc_saved_props_v2', jsonEncode(_savedProperties));
    } catch (_) {}
  }

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: kObsidian,
        content: Text(msg, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  void _showSimpleHelp(String title, String explanation) {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: kObsidianSoft,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: kGold, width: 1.5),
        ),
        title: Row(
          children: [
            Container(
              width: 26,
              height: 26,
              decoration: const BoxDecoration(color: kGold, shape: BoxShape.circle),
              alignment: Alignment.center,
              child: const Text('?', style: TextStyle(color: kObsidian, fontWeight: FontWeight.w900, fontSize: 15)),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                title,
                style: const TextStyle(color: kGold, fontSize: 16, fontWeight: FontWeight.w800),
              ),
            ),
          ],
        ),
        content: Text(
          explanation,
          style: const TextStyle(color: Color(0xFFF5F4EF), fontSize: 14, height: 1.48),
        ),
        actions: [
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: kGold, foregroundColor: kObsidian),
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Entendido', style: TextStyle(fontWeight: FontWeight.w800)),
          ),
        ],
      ),
    );
  }

  Widget _helpIconButton(String title, String explanation, {bool darkSurface = false}) {
    return InkWell(
      borderRadius: BorderRadius.circular(99),
      onTap: () => _showSimpleHelp(title, explanation),
      child: Container(
        width: 23,
        height: 23,
        margin: const EdgeInsets.only(left: 6),
        decoration: BoxDecoration(
          color: darkSurface ? kGold.withValues(alpha: 0.2) : const Color(0xFFFFF3B0),
          shape: BoxShape.circle,
          border: Border.all(color: kGoldDeep, width: 1.3),
        ),
        alignment: Alignment.center,
        child: Text(
          '?',
          style: TextStyle(
            color: darkSurface ? kGold : kObsidian,
            fontSize: 12,
            fontWeight: FontWeight.w900,
          ),
        ),
      ),
    );
  }

  Widget _labelWithHelp(String text, String helpTitle, String helpBody) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          Expanded(
            child: Text(
              text,
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12.8, color: kObsidian),
            ),
          ),
          _helpIconButton(helpTitle, helpBody),
        ],
      ),
    );
  }

  Future<void> _evaluatePropertyNow() async {
    final addr = _addressCtrl.text.trim();
    if (addr.length < 4) {
      _toast('Escribe la calle y el número del local que quieres revisar.');
      return;
    }
    if (_selectedActivities.isEmpty) {
      _toast('Marca al menos un tipo de negocio.');
      return;
    }

    final payload = {
      'communeId': _selectedCommuneId,
      'address': addr,
      'areaM2': int.tryParse(_areaCtrl.text.trim()) ?? 0,
      'rolSii': _rolCtrl.text.trim(),
      'activityIds': _selectedActivities.toList(),
      'cipStatus': _cipStatus,
      'recepcionStatus': _recepcionStatus,
      'isCopropiedad': _copropiedadStatus != 'no_aplica',
      'copropiedadStatus': _copropiedadStatus,
      'extractionDuctStatus': _ductoStatus,
      'universalAccessStatus': _accesibilidadStatus,
      'isPatrimonial': _isPatrimonial,
    };

    Map<String, dynamic>? resultPassport;
    try {
      final res = await http
          .post(
            Uri.parse('$kDefaultWebOrigin/api/evaluations'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(payload),
          )
          .timeout(const Duration(seconds: 4));
      if (res.statusCode == 201) {
        final data = jsonDecode(res.body) as Map<String, dynamic>;
        resultPassport = Map<String, dynamic>.from(data['passport'] as Map);
      }
    } catch (_) {}

    resultPassport ??= _evaluateOnDevice(payload);

    setState(() {
      _currentResult = resultPassport;
      final idx = _savedProperties.indexWhere(
        (p) =>
            p['property']?['communeId'] == resultPassport!['property']?['communeId'] &&
            p['property']?['address'].toString().toLowerCase() == addr.toLowerCase(),
      );
      if (idx >= 0) {
        _savedProperties[idx] = resultPassport!;
      } else {
        _savedProperties.insert(0, resultPassport!);
      }
    });
    await _persistProperties();
    _toast('Diagnóstico listo y guardado en Mis Locales.');
  }

  Map<String, dynamic> _evaluateOnDevice(Map<String, dynamic> p) {
    final commune = _communesCatalog.firstWhere(
      (c) => c['id'] == p['communeId'],
      orElse: () => _communesCatalog.first,
    );
    final cip = p['cipStatus'].toString();
    final rec = p['recepcionStatus'].toString();
    final cop = p['copropiedadStatus'].toString();
    final duct = p['extractionDuctStatus'].toString();

    final acts = (p['activityIds'] as List).map((id) {
      final actMeta = _activitiesCatalog.firstWhere(
        (a) => a['id'] == id,
        orElse: () => _activitiesCatalog.first,
      );
      String status = 'FAVORABLE';
      final restrictions = <String>[];
      final missing = <String>[];

      if (cip == 'prohibido_cip' || cop == 'prohibe_giro') {
        status = 'INCOMPATIBLE';
        restrictions.add('El certificado municipal o el reglamento del edificio prohíbe este rubro.');
      } else if (actMeta['needsDuct'] == true && duct == 'no_factible') {
        status = 'INCOMPATIBLE';
        restrictions.add('Un restaurante con cocina caliente necesita salida de humos y olores.');
      } else {
        if (cip == 'condicionado_cip') {
          status = 'CONDICIONADO';
          restrictions.add('Cumplir condiciones indicadas en el CIP (como estacionamientos o vía principal).');
        }
        if (rec == 'comprobada_otro_destino') {
          status = 'CONDICIONADO';
          restrictions.add('El inmueble figura como vivienda u oficina: requiere trámite de Cambio de Destino.');
        }
        if (cop == 'no_revisado') {
          status = 'CONDICIONADO';
          missing.add('Pedir y leer el Reglamento de Copropiedad del edificio.');
        }
        if (actMeta['needsDuct'] == true && duct != 'instalado_aprobado') {
          status = 'CONDICIONADO';
          restrictions.add('Confirmar por dónde subirá el ducto de extracción de cocina.');
        }
        if (_isPatrimonial) {
          status = 'CONDICIONADO';
          restrictions.add('Zona o edificio histórico: remodelaciones y letreros requieren permiso adicional.');
        }
        if (cip == 'no_aportado' || cip == 'en_tramite') {
          status = 'INSUFICIENTE';
          missing.add('Solicitar el Certificado de Informaciones Previas (CIP) en la Municipalidad de ${commune['name']}.');
        }
        if (rec == 'no_comprobada') {
          if (status == 'FAVORABLE') status = 'CONDICIONADO';
          missing.add('Pedir el Certificado de Recepción Definitiva Municipal al propietario.');
        }
      }

      return {
        'activityId': actMeta['id'],
        'activityName': actMeta['name'],
        'categoryName': actMeta['category'],
        'status': status,
        'statusLabel': _statusLabel(status),
        'summary': _statusSummary(status, actMeta['name'].toString(), commune['name'].toString()),
        'restrictions': restrictions,
        'missing': missing,
      };
    }).toList();

    const order = ['FAVORABLE', 'CONDICIONADO', 'INSUFICIENTE', 'INCOMPATIBLE'];
    acts.sort((a, b) => order.indexOf(a['status'].toString()).compareTo(order.indexOf(b['status'].toString())));
    final bestStatus = acts.first['status'].toString();

    return {
      'id': 'loc_${DateTime.now().millisecondsSinceEpoch}',
      'overallStatus': bestStatus,
      'overallStatusLabel': _statusLabel(bestStatus),
      'updatedAt': DateTime.now().toIso8601String().substring(0, 10),
      'property': {
        'address': p['address'],
        'communeId': commune['id'],
        'communeName': commune['name'],
        'areaM2': p['areaM2'],
        'rolSii': p['rolSii'].toString().isEmpty ? 'No informado' : p['rolSii'],
        'cipStatus': cip,
        'recepcionStatus': rec,
      },
      'domPortal': commune['domPortal'],
      'activityResults': acts,
    };
  }

  String _statusLabel(String code) {
    switch (code) {
      case 'FAVORABLE':
        return 'Viable según los documentos indicados';
      case 'CONDICIONADO':
        return 'Posible, resolviendo puntos pendientes';
      case 'INCOMPATIBLE':
        return 'Restricción importante detectada';
      default:
        return 'Faltan documentos básicos para confirmar';
    }
  }

  String _statusSummary(String code, String actName, String communeName) {
    switch (code) {
      case 'FAVORABLE':
        return 'Tus documentos declarados en $communeName son compatibles con "$actName". Gestiona tu patente y permisos del rubro antes de abrir.';
      case 'CONDICIONADO':
        return 'Podría servir para "$actName", pero conviene aclarar o presupuestar los puntos pendientes antes de firmar.';
      case 'INCOMPATIBLE':
        return 'Atención: existe una restricción para "$actName". No firmes ni entregues garantía sin aclarar este bloqueo.';
      default:
        return 'Aún faltan certificados municipales clave en $communeName (especialmente el CIP) para confirmar con seguridad.';
    }
  }

  Color _statusBg(String code) {
    switch (code) {
      case 'FAVORABLE':
        return const Color(0xFFF0FDF4);
      case 'CONDICIONADO':
        return const Color(0xFFFFFBEB);
      case 'INCOMPATIBLE':
        return const Color(0xFFFEF2F2);
      default:
        return const Color(0xFFF3F2EC);
    }
  }

  Color _statusFg(String code) {
    switch (code) {
      case 'FAVORABLE':
        return const Color(0xFF166534);
      case 'CONDICIONADO':
        return const Color(0xFF92400E);
      case 'INCOMPATIBLE':
        return const Color(0xFF991B1B);
      default:
        return const Color(0xFF3B3A34);
    }
  }

  Widget _statusPill(String code, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
      decoration: BoxDecoration(
        color: _statusBg(code),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: _statusFg(code).withValues(alpha: 0.45)),
      ),
      child: Text(
        label,
        style: TextStyle(color: _statusFg(code), fontSize: 11.5, fontWeight: FontWeight.w800),
      ),
    );
  }

  void _runMobileComparison() {
    final valid = _cmpRows.where((r) => (r['address'] ?? '').trim().length >= 3).toList();
    if (valid.length < 2) {
      _toast('Escribe la dirección de al menos 2 locales para compararlos.');
      return;
    }

    final scored = valid.map((row) {
      final cip = row['cipStatus'] ?? 'no_aportado';
      final rent = double.tryParse(row['rentUf'] ?? '') ?? 0;
      final capex = double.tryParse(row['capexUf'] ?? '') ?? 0;
      final firstYearUf = rent * 12 + capex;

      int score = 50;
      String status = 'INSUFICIENTE';
      if (cip == 'prohibido_cip') {
        score = 16;
        status = 'INCOMPATIBLE';
      } else if (cip == 'permitido_cip') {
        score = 90;
        status = 'FAVORABLE';
      } else if (cip == 'condicionado_cip') {
        score = 72;
        status = 'CONDICIONADO';
      }
      if (firstYearUf > 0 && status != 'INCOMPATIBLE') {
        score = (score - (firstYearUf / 180).clamp(0, 14)).round();
      }
      final communeName = _communesCatalog
          .firstWhere((c) => c['id'] == row['communeId'], orElse: () => _communesCatalog.first)['name'];

      return {
        'address': row['address']!.trim(),
        'communeName': communeName,
        'status': status,
        'statusLabel': _statusLabel(status),
        'score': score,
        'rentUf': rent,
        'firstYearUf': firstYearUf.round(),
      };
    }).toList();

    scored.sort((a, b) => (b['score'] as int).compareTo(a['score'] as int));
    setState(() => _cmpRanked = scored);
    _toast('Comparación ordenada de mejor a menor opción.');
  }

  Future<void> _deleteAllUserData() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Eliminar mis datos guardados'),
        content: const Text(
          '¿Confirmas borrar permanentemente todos tus locales guardados y tus datos de perfil de este dispositivo?',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Cancelar')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFFDC2626)),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Eliminar todo'),
          ),
        ],
      ),
    );
    if (confirm != true) return;

    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('lc_saved_props_v2');
    await prefs.remove('lc_profile_brand_v2');
    setState(() {
      _savedProperties = [];
      _currentResult = null;
      _profileBrand = {'agencyName': '', 'brokerName': '', 'phone': '', 'email': ''};
      _agencyCtrl.clear();
      _brokerCtrl.clear();
      _phoneCtrl.clear();
      _emailCtrl.clear();
    });
    _toast('Tus datos fueron eliminados por completo.');
  }

  void _goToSection(int index) {
    setState(() => _sectionIndex = index);
    Navigator.of(context).maybePop();
  }

  @override
  Widget build(BuildContext context) {
    final isIOS = Theme.of(context).platform == TargetPlatform.iOS;

    return Scaffold(
      key: _scaffoldKey,
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Abrir menú de 3 líneas',
          icon: const Icon(Icons.menu_rounded, color: kGold, size: 27),
          onPressed: () => _scaffoldKey.currentState?.openDrawer(),
        ),
        titleSpacing: 0,
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: kGold, width: 1.4),
                image: const DecorationImage(
                  image: AssetImage('assets/localcheck_logo_round.png'),
                  fit: BoxFit.cover,
                ),
              ),
            ),
            const SizedBox(width: 10),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'LOCALCHECK',
                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15.5, letterSpacing: 1.1),
                  ),
                  Text(
                    'Pasaporte de Factibilidad Comercial',
                    style: TextStyle(fontSize: 10.8, color: Color(0xFFC7C4B8)),
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Diccionario fácil (?)',
            onPressed: () => setState(() => _sectionIndex = 4),
            icon: Container(
              width: 28,
              height: 28,
              decoration: BoxDecoration(
                color: kGold.withValues(alpha: 0.18),
                shape: BoxShape.circle,
                border: Border.all(color: kGold),
              ),
              alignment: Alignment.center,
              child: const Text('?', style: TextStyle(color: kGold, fontWeight: FontWeight.w900)),
            ),
          ),
          const SizedBox(width: 6),
        ],
      ),
      drawer: _buildLateralDrawer(),
      body: SafeArea(
        child: IndexedStack(
          index: _sectionIndex,
          children: [
            _buildInicioView(),
            _buildEvaluadorView(),
            _buildMisLocalesView(),
            _buildComparadorView(),
            _buildGuiaPerfilView(isIOS),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        backgroundColor: Colors.white,
        indicatorColor: kGold,
        selectedIndex: _sectionIndex,
        onDestinationSelected: (idx) => setState(() => _sectionIndex = idx),
        destinations: [
          const NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Inicio'),
          const NavigationDestination(icon: Icon(Icons.search_rounded), label: 'Revisar'),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: _savedProperties.isNotEmpty,
              label: Text('${_savedProperties.length}'),
              child: const Icon(Icons.folder_copy_outlined),
            ),
            label: 'Mis locales',
          ),
          const NavigationDestination(icon: Icon(Icons.compare_arrows_rounded), label: 'Comparar'),
          const NavigationDestination(icon: Icon(Icons.help_outline_rounded), label: 'Guía y Perfil'),
        ],
      ),
    );
  }

  /* MENÚ LATERAL DE 3 LÍNEAS CON (?) EN CADA SECCIÓN */
  Widget _buildLateralDrawer() {
    final items = [
      (0, '0. Inicio y resumen', 'Conoce cómo funciona LOCALCHECK y qué significan los 4 resultados posibles.'),
      (1, '1. Revisar un local', 'Ingresa la dirección y los papeles de un local para saber si sirve para tu negocio.'),
      (2, '2. Mis locales (${_savedProperties.length})', 'Consulta las propiedades que tú mismo has evaluado sin datos de relleno.'),
      (3, '3. Comparar ubicaciones', 'Compara entre 2 y 10 direcciones reales según documentos y costos en UF.'),
      (4, '4. Guía fácil y Mi Perfil', 'Aprende qué significa cada documento municipal y personaliza tus informes.'),
    ];

    return Drawer(
      backgroundColor: kObsidian,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 16, 14, 14),
              child: Row(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(10),
                    child: Image.asset('assets/logo_localcheck.png', width: 42, height: 42, fit: BoxFit.cover),
                  ),
                  const SizedBox(width: 12),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('LOCALCHECK', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900, letterSpacing: 1)),
                        Text('Menú paso a paso', style: TextStyle(color: Color(0xFFC7C4B8), fontSize: 12)),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close, color: Colors.white),
                  ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
              color: kGold.withValues(alpha: 0.08),
              child: const Text(
                'Toca cualquier sección para ir a ella, o toca (?) para leer una explicación sencilla.',
                style: TextStyle(color: Color(0xFFD8D5C8), fontSize: 12),
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(14),
                children: items.map((item) {
                  final active = _sectionIndex == item.$1;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: Row(
                      children: [
                        Expanded(
                          child: Material(
                            color: active ? kGold : Colors.white.withValues(alpha: 0.06),
                            borderRadius: BorderRadius.circular(12),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(12),
                              onTap: () => _goToSection(item.$1),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                                child: Text(
                                  item.$2,
                                  style: TextStyle(
                                    color: active ? kObsidian : Colors.white,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 13.5,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        _helpIconButton(item.$2, item.$3, darkSurface: true),
                      ],
                    ),
                  );
                }).toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  /* VISTA 0: INICIO 3D CORPORATIVO */
  Widget _buildInicioView() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(24),
            gradient: const LinearGradient(
              colors: [Color(0xFF090908), Color(0xFF1A1915)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            border: Border.all(color: kGold.withValues(alpha: 0.45)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.22),
                blurRadius: 28,
                offset: const Offset(0, 14),
              ),
            ],
          ),
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Image.asset(
                  'assets/localcheck_banner_text.png',
                  width: double.infinity,
                  fit: BoxFit.cover,
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Antes de arrendar un local, revisa si sirve para tu negocio.',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                        height: 1.15,
                      ),
                    ),
                  ),
                  _helpIconButton(
                    '¿Qué hace LOCALCHECK?',
                    'Te ayuda a revisar en palabras simples si un local tiene los documentos necesarios para abrir tu negocio, qué obstáculos resolver y qué pedirle al propietario antes de firmar.',
                    darkSurface: true,
                  ),
                ],
              ),
              const SizedBox(height: 10),
              const Text(
                'Cobertura en Providencia, Las Condes, Santiago, Ñuñoa y Vitacura para Comida, Salud, Farmacias y Comercio.',
                style: TextStyle(color: Color(0xFFD5D2C6), fontSize: 13.5),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: kGold,
                    foregroundColor: kObsidian,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: () => setState(() => _sectionIndex = 1),
                  icon: const Icon(Icons.bolt_rounded),
                  label: const Text(
                    'Empezar a revisar un local',
                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14.5),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        _build3DInfoCard(
          step: 'PASO 1',
          title: 'Revisar un local por dirección',
          body: 'Responde preguntas sencillas sobre los papeles del local. Cada campo incluye un botón (?) que te explica qué significa.',
          help: 'No necesitas saber de leyes municipales: si aún no tienes un documento, te diremos dónde conseguirlo.',
          onTap: () => setState(() => _sectionIndex = 1),
        ),
        const SizedBox(height: 12),
        _build3DInfoCard(
          step: 'PASO 2',
          title: 'Pasaporte Comercial reutilizable',
          body: 'Guarda en tu teléfono cada propiedad que revises para actualizar sus documentos cuando el dueño te los envíe.',
          help: 'Tus propiedades se guardan solo en tu teléfono, sin mezclarse con otros usuarios ni mostrar datos ficticios.',
          onTap: () => setState(() => _sectionIndex = 2),
        ),
        const SizedBox(height: 12),
        _build3DInfoCard(
          step: 'PASO 3',
          title: 'Comparar varias opciones',
          body: 'Si estás visitando varios locales, ponlos frente a frente para ver cuál tiene menos trabas y mejor costo en UF.',
          help: 'Ideal para franquicias, cadenas o emprendedores que están decidiendo entre 2 y 10 direcciones candidatas.',
          onTap: () => setState(() => _sectionIndex = 3),
        ),
      ],
    );
  }

  Widget _build3DInfoCard({
    required String step,
    required String title,
    required String body,
    required String help,
    required VoidCallback onTap,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE3E0D6)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 18,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                    decoration: BoxDecoration(color: kObsidian, borderRadius: BorderRadius.circular(99)),
                    child: Text(step, style: const TextStyle(color: kGold, fontSize: 10.5, fontWeight: FontWeight.w900)),
                  ),
                  const Spacer(),
                  _helpIconButton(title, help),
                ],
              ),
              const SizedBox(height: 8),
              Text(title, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16.5)),
              const SizedBox(height: 4),
              Text(body, style: const TextStyle(fontSize: 13.2, color: Color(0xFF5A5850))),
            ],
          ),
        ),
      ),
    );
  }

  /* VISTA 1: EVALUADOR GUIADO CON (?) EN CADA CAMPO */
  Widget _buildEvaluadorView() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFFFFF8D6),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFE6D27A)),
          ),
          child: const Text(
            kClientDisclaimer,
            style: TextStyle(fontSize: 12, color: Color(0xFF4F4000), fontWeight: FontWeight.w600),
          ),
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: const Color(0xFFE3E0D6)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.05),
                blurRadius: 18,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Revisar un local comercial',
                      style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18),
                    ),
                  ),
                  _helpIconButton(
                    'Cómo revisar un local',
                    'Escribe la dirección real del inmueble y responde qué documentos tienes hoy. Si te falta alguno, te armaremos la lista exacta para pedírsela al propietario.',
                  ),
                ],
              ),
              const SizedBox(height: 14),
              _labelWithHelp(
                'Comuna del local',
                'Comuna del local',
                'Elige la municipalidad a la que pertenece la propiedad (Providencia, Las Condes, Santiago, Ñuñoa o Vitacura).',
              ),
              DropdownButtonFormField<String>(
                initialValue: _selectedCommuneId,
                items: _communesCatalog
                    .map((c) => DropdownMenuItem(value: c['id'], child: Text(c['name']!)))
                    .toList(),
                onChanged: (v) => setState(() => _selectedCommuneId = v ?? 'providencia'),
              ),
              const SizedBox(height: 12),
              _labelWithHelp(
                'Dirección y número del local',
                'Dirección del local',
                'Escribe la calle, el número y el local o piso si corresponde.',
              ),
              TextField(
                controller: _addressCtrl,
                decoration: const InputDecoration(hintText: 'Ejemplo: Av. Providencia 1550, Local 3'),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _labelWithHelp(
                          'Tamaño (m²)',
                          'Tamaño en metros cuadrados',
                          'Superficie útil aproximada del local para verificar que quepan baños y áreas de atención.',
                        ),
                        TextField(
                          controller: _areaCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(hintText: 'Ej: 80'),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _labelWithHelp(
                          'Rol (opcional)',
                          'Número de Rol',
                          'Código con que la municipalidad identifica la propiedad. Si no lo tienes a mano, déjalo vacío.',
                        ),
                        TextField(
                          controller: _rolCtrl,
                          decoration: const InputDecoration(hintText: 'Opcional'),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              _labelWithHelp(
                '¿Qué negocio(s) quieres abrir?',
                'Tipo de negocio o rubro',
                'Puedes marcar uno o varios negocios para saber al mismo tiempo cuáles son viables en este local.',
              ),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: _activitiesCatalog.map((act) {
                  final id = act['id'].toString();
                  final selected = _selectedActivities.contains(id);
                  return FilterChip(
                    selected: selected,
                    selectedColor: kGold,
                    label: Text(
                      act['name'].toString(),
                      style: TextStyle(
                        fontSize: 12.2,
                        fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                      ),
                    ),
                    onSelected: (val) {
                      setState(() {
                        if (val) {
                          _selectedActivities.add(id);
                        } else {
                          _selectedActivities.remove(id);
                        }
                      });
                    },
                  );
                }).toList(),
              ),
              const SizedBox(height: 14),
              _labelWithHelp(
                'Certificado Municipal de Uso de Suelo (CIP)',
                '¿Qué es el CIP?',
                'Es el documento oficial de la municipalidad que indica qué negocios se permiten en esa dirección. Si aún no lo tienes, elige "Todavía no tengo el CIP".',
              ),
              DropdownButtonFormField<String>(
                initialValue: _cipStatus,
                isExpanded: true,
                items: const [
                  DropdownMenuItem(value: 'no_aportado', child: Text('Todavía no tengo el CIP')),
                  DropdownMenuItem(value: 'permitido_cip', child: Text('Tengo CIP y permite el negocio')),
                  DropdownMenuItem(value: 'condicionado_cip', child: Text('Tengo CIP y pide condiciones')),
                  DropdownMenuItem(value: 'prohibido_cip', child: Text('Tengo CIP y NO permite este uso')),
                  DropdownMenuItem(value: 'en_tramite', child: Text('Ya lo pedí en la municipalidad')),
                ],
                onChanged: (v) => setState(() => _cipStatus = v ?? 'no_aportado'),
              ),
              const SizedBox(height: 12),
              _labelWithHelp(
                'Recepción Definitiva Municipal',
                '¿Qué es la Recepción Definitiva?',
                'Confirma para qué uso fue aprobada la construcción. Si fue recibida como casa u oficina, necesitarás tramitar un Cambio de Destino antes de abrir.',
              ),
              DropdownButtonFormField<String>(
                initialValue: _recepcionStatus,
                isExpanded: true,
                items: const [
                  DropdownMenuItem(value: 'no_comprobada', child: Text('Aún no la he revisado')),
                  DropdownMenuItem(value: 'comprobada_comercial', child: Text('Aprobado como Local Comercial')),
                  DropdownMenuItem(value: 'comprobada_otro_destino', child: Text('Aprobado como Casa u Oficina')),
                ],
                onChanged: (v) => setState(() => _recepcionStatus = v ?? 'no_comprobada'),
              ),
              const SizedBox(height: 12),
              _labelWithHelp(
                'Reglas del edificio o galería',
                'Reglamento de Copropiedad',
                'Si el local está en un edificio o galería, el reglamento interno de la comunidad puede prohibir restaurantes, olores o ciertos rubros.',
              ),
              DropdownButtonFormField<String>(
                initialValue: _copropiedadStatus,
                isExpanded: true,
                items: const [
                  DropdownMenuItem(value: 'no_revisado', child: Text('En edificio, falta leer reglamento')),
                  DropdownMenuItem(value: 'permite_comercio', child: Text('Reglamento permite este negocio')),
                  DropdownMenuItem(value: 'prohibe_giro', child: Text('Reglamento prohíbe este rubro')),
                  DropdownMenuItem(value: 'no_aplica', child: Text('Propiedad independiente (sin edificio)')),
                ],
                onChanged: (v) => setState(() => _copropiedadStatus = v ?? 'no_revisado'),
              ),
              const SizedBox(height: 12),
              _labelWithHelp(
                'Salida de humos y olores',
                'Ducto de extracción',
                'Obligatorio si vas a instalar restaurante con cocina caliente. Indica si ya existe ducto al techo o si se puede instalar.',
              ),
              DropdownButtonFormField<String>(
                initialValue: _ductoStatus,
                isExpanded: true,
                items: const [
                  DropdownMenuItem(value: 'por_verificar', child: Text('Por revisar en visita al local')),
                  DropdownMenuItem(value: 'instalado_aprobado', child: Text('Ya tiene ducto hasta el techo')),
                  DropdownMenuItem(value: 'factible_adecuacion', child: Text('Posible instalar ducto')),
                  DropdownMenuItem(value: 'no_factible', child: Text('Imposible instalar ducto')),
                ],
                onChanged: (v) => setState(() => _ductoStatus = v ?? 'por_verificar'),
              ),
              const SizedBox(height: 12),
              _labelWithHelp(
                'Entrada accesible (sin escalones)',
                'Acceso para movilidad reducida',
                'Todo local abierto al público debe permitir el ingreso en silla de ruedas a nivel de vereda o con rampa reglamentaria.',
              ),
              DropdownButtonFormField<String>(
                initialValue: _accesibilidadStatus,
                isExpanded: true,
                items: const [
                  DropdownMenuItem(value: 'por_verificar', child: Text('Por revisar en terreno')),
                  DropdownMenuItem(value: 'cumple_verificado', child: Text('Entrada a nivel y baño accesible')),
                  DropdownMenuItem(value: 'adecuacion_menor', child: Text('Requiere hacer rampa o ajuste')),
                  DropdownMenuItem(value: 'desnivel_sin_solucion', child: Text('Escalones difíciles de salvar')),
                ],
                onChanged: (v) => setState(() => _accesibilidadStatus = v ?? 'por_verificar'),
              ),
              const SizedBox(height: 8),
              Material(
                color: Colors.transparent,
                child: SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  activeThumbColor: kObsidian,
                  activeTrackColor: kGold,
                  title: Row(
                    children: [
                      const Expanded(
                        child: Text(
                          '¿Está en barrio o edificio histórico?',
                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                        ),
                      ),
                      _helpIconButton(
                        'Zona o inmueble patrimonial',
                        'En sectores históricos protegidos, remodelar o instalar letreros pide autorización adicional.',
                      ),
                    ],
                  ),
                  value: _isPatrimonial,
                  onChanged: (v) => setState(() => _isPatrimonial = v),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: kGold,
                    foregroundColor: kObsidian,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: _evaluatePropertyNow,
                  child: const Text(
                    'Obtener diagnóstico y guardar local',
                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14.5),
                  ),
                ),
              ),
            ],
          ),
        ),
        if (_currentResult != null) ...[
          const SizedBox(height: 16),
          _buildResultCard(_currentResult!),
        ],
      ],
    );
  }

  Widget _buildResultCard(Map<String, dynamic> res) {
    final prop = Map<String, dynamic>.from(res['property'] as Map? ?? {});
    final acts = List<Map<String, dynamic>>.from(res['activityResults'] as List? ?? []);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: kGoldDeep, width: 1.5),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.07),
            blurRadius: 20,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _statusPill(
            res['overallStatus']?.toString() ?? 'INSUFICIENTE',
            res['overallStatusLabel']?.toString() ?? '',
          ),
          const SizedBox(height: 10),
          Text(
            '${prop['address']} · ${prop['communeName']}',
            style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 17.5),
          ),
          const Divider(height: 22),
          ...acts.map((a) {
            final restrictions = List<dynamic>.from(a['restrictions'] as List? ?? []);
            return Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(13),
              decoration: BoxDecoration(
                color: kIvoryBg,
                borderRadius: BorderRadius.circular(13),
                border: Border.all(color: const Color(0xFFE3E0D6)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          a['activityName']?.toString() ?? '',
                          style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14.5),
                        ),
                      ),
                      _statusPill(
                        a['status']?.toString() ?? 'INSUFICIENTE',
                        a['status']?.toString() == 'FAVORABLE'
                            ? 'Viable'
                            : a['status']?.toString() == 'CONDICIONADO'
                                ? 'Con condiciones'
                                : a['status']?.toString() == 'INCOMPATIBLE'
                                    ? 'Restricción'
                                    : 'Faltan papeles',
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    a['summary']?.toString() ?? '',
                    style: const TextStyle(fontSize: 13, color: Color(0xFF33322C)),
                  ),
                  if (restrictions.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    ...restrictions.map((r) {
                      final text = r is Map ? '${r['title']}: ${r['detail']}' : r.toString();
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text(
                          '• $text',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF92400E), fontWeight: FontWeight.w600),
                        ),
                      );
                    }),
                  ],
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  /* VISTA 2: MIS LOCALES GUARDADOS (SIN DATOS FICTICIOS) */
  Widget _buildMisLocalesView() {
    if (_savedProperties.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(18),
                child: Image.asset('assets/logo_localcheck.png', width: 76, height: 76),
              ),
              const SizedBox(height: 16),
              const Text(
                'Aún no tienes locales guardados',
                style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18),
              ),
              const SizedBox(height: 8),
              const Text(
                'Aquí solo aparecen las propiedades reales que tú evalúas, sin datos de ejemplo ni relleno.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13.8, color: Color(0xFF5F5D55)),
              ),
              const SizedBox(height: 18),
              FilledButton(
                style: FilledButton.styleFrom(backgroundColor: kGold, foregroundColor: kObsidian),
                onPressed: () => setState(() => _sectionIndex = 1),
                child: const Text('Revisar mi primer local', style: TextStyle(fontWeight: FontWeight.w900)),
              ),
            ],
          ),
        ),
      );
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Mis locales guardados',
                style: TextStyle(fontWeight: FontWeight.w900, fontSize: 19),
              ),
            ),
            _helpIconButton(
              'Mis locales guardados',
              'Toca cualquier propiedad para ver su diagnóstico o quítala cuando ya no la necesites.',
            ),
          ],
        ),
        const SizedBox(height: 12),
        ..._savedProperties.map((p) {
          final prop = Map<String, dynamic>.from(p['property'] as Map? ?? {});
          return Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE3E0D6)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      prop['communeName']?.toString() ?? '',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Color(0xFF77756B)),
                    ),
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      icon: const Icon(Icons.delete_outline, size: 20, color: Color(0xFFB91C1C)),
                      onPressed: () async {
                        setState(() => _savedProperties.removeWhere((x) => x['id'] == p['id']));
                        await _persistProperties();
                        _toast('Local quitado de tu lista.');
                      },
                    ),
                  ],
                ),
                Text(
                  prop['address']?.toString() ?? '',
                  style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
                ),
                const SizedBox(height: 8),
                _statusPill(
                  p['overallStatus']?.toString() ?? 'INSUFICIENTE',
                  p['overallStatusLabel']?.toString() ?? '',
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  /* VISTA 3: COMPARADOR LIMPIO DE UBICACIONES REALES */
  Widget _buildComparadorView() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Comparar mis opciones de local',
                style: TextStyle(fontWeight: FontWeight.w900, fontSize: 19),
              ),
            ),
            _helpIconButton(
              'Comparador de locales',
              'Ingresa entre 2 y 10 direcciones candidatas con su estado de CIP y arriendo en UF. Te mostraremos cuál está mejor preparada.',
            ),
          ],
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _cmpActivityId,
          decoration: const InputDecoration(labelText: 'Negocio que deseas abrir'),
          items: _activitiesCatalog
              .map((a) => DropdownMenuItem(value: a['id'].toString(), child: Text(a['name'].toString())))
              .toList(),
          onChanged: (v) => setState(() => _cmpActivityId = v ?? 'cafeteria'),
        ),
        const SizedBox(height: 12),
        ..._cmpRows.asMap().entries.map((entry) {
          final i = entry.key;
          final row = entry.value;
          return Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(13),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(15),
              border: Border.all(color: const Color(0xFFE3E0D6)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Opción #${i + 1}', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13)),
                const SizedBox(height: 8),
                TextFormField(
                  initialValue: row['address'],
                  decoration: InputDecoration(hintText: 'Dirección opción #${i + 1}'),
                  onChanged: (v) => row['address'] = v,
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: row['communeId'],
                        isExpanded: true,
                        items: _communesCatalog
                            .map((c) => DropdownMenuItem(value: c['id'], child: Text(c['name']!)))
                            .toList(),
                        onChanged: (v) => setState(() => row['communeId'] = v ?? 'providencia'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: row['cipStatus'],
                        isExpanded: true,
                        items: const [
                          DropdownMenuItem(value: 'no_aportado', child: Text('Sin CIP')),
                          DropdownMenuItem(value: 'permitido_cip', child: Text('CIP permite')),
                          DropdownMenuItem(value: 'condicionado_cip', child: Text('Condicionado')),
                          DropdownMenuItem(value: 'prohibido_cip', child: Text('CIP prohíbe')),
                        ],
                        onChanged: (v) => setState(() => row['cipStatus'] = v ?? 'no_aportado'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        initialValue: row['rentUf'],
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(hintText: 'Arriendo UF/mes'),
                        onChanged: (v) => row['rentUf'] = v,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextFormField(
                        initialValue: row['capexUf'],
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(hintText: 'Arreglos UF'),
                        onChanged: (v) => row['capexUf'] = v,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          );
        }),
        Row(
          children: [
            if (_cmpRows.length < 10)
              OutlinedButton.icon(
                onPressed: () => setState(() {
                  _cmpRows.add({
                    'address': '',
                    'communeId': 'providencia',
                    'cipStatus': 'no_aportado',
                    'rentUf': '',
                    'capexUf': '',
                  });
                }),
                icon: const Icon(Icons.add),
                label: const Text('Agregar local'),
              ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton(
                style: FilledButton.styleFrom(backgroundColor: kGold, foregroundColor: kObsidian),
                onPressed: _runMobileComparison,
                child: const Text('Ordenar opciones', style: TextStyle(fontWeight: FontWeight.w900)),
              ),
            ),
          ],
        ),
        if (_cmpRanked.isNotEmpty) ...[
          const SizedBox(height: 16),
          ..._cmpRanked.asMap().entries.map((e) {
            final rank = e.key + 1;
            final item = e.value;
            return Container(
              margin: const EdgeInsets.only(bottom: 9),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: rank == 1 ? const Color(0xFFFFFDF0) : Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: rank == 1 ? kGoldDeep : const Color(0xFFE3E0D6), width: rank == 1 ? 1.6 : 1),
              ),
              child: Row(
                children: [
                  CircleAvatar(
                    backgroundColor: rank == 1 ? kGold : kObsidian,
                    foregroundColor: rank == 1 ? kObsidian : Colors.white,
                    child: Text('#$rank', style: const TextStyle(fontWeight: FontWeight.w900)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item['address'].toString(), style: const TextStyle(fontWeight: FontWeight.w900)),
                        Text(
                          '${item['communeName']} · ${item['statusLabel']}',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF5F5D55)),
                        ),
                      ],
                    ),
                  ),
                  Text('${item['score']}/100', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                ],
              ),
            );
          }),
        ],
      ],
    );
  }

  /* VISTA 4: DICCIONARIO FÁCIL Y MI PERFIL (CUMPLIMIENTO TIENDAS) */
  Widget _buildGuiaPerfilView(bool isIOS) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Diccionario fácil en palabras simples',
                style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18.5),
              ),
            ),
            _helpIconButton(
              'Aprende mientras usas la app',
              'Aquí tienes explicados los documentos básicos que te pedirán al arrendar un local en Chile.',
            ),
          ],
        ),
        const SizedBox(height: 10),
        _glossaryTile(
          'CIP (Certificado de Informaciones Previas)',
          'Documento de la municipalidad que dice qué negocios están permitidos o prohibidos en esa dirección exacta.',
        ),
        _glossaryTile(
          'Recepción Definitiva Municipal',
          'Certificado de Obras Municipales que confirma si la construcción está aprobada como Local Comercial o como Vivienda/Oficina.',
        ),
        _glossaryTile(
          'Reglamento de Copropiedad',
          'Reglas internas del edificio o galería. Puede prohibir cocinas, humos o ciertos horarios aunque la municipalidad los permita.',
        ),
        _glossaryTile(
          'Permiso de Salud (SEREMI / ISP)',
          'Autorización sanitaria obligatoria antes de sacar patente para cafeterías, restaurantes, minimarkets con frío, centros médicos y farmacias.',
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: const Color(0xFFE3E0D6)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Mis datos para personalizar informes',
                      style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16.5),
                    ),
                  ),
                  _helpIconButton(
                    'Datos de tu perfil comercial',
                    'Si eres corredor o asesor, guarda aquí tu nombre y contacto para identificar tus expedientes.',
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _agencyCtrl,
                decoration: const InputDecoration(labelText: 'Corredora o Empresa (opcional)'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _brokerCtrl,
                decoration: const InputDecoration(labelText: 'Tu nombre y apellido'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _phoneCtrl,
                decoration: const InputDecoration(labelText: 'Teléfono o WhatsApp'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _emailCtrl,
                decoration: const InputDecoration(labelText: 'Correo de contacto'),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: kObsidian, foregroundColor: kGold),
                  onPressed: () async {
                    final next = {
                      'agencyName': _agencyCtrl.text.trim(),
                      'brokerName': _brokerCtrl.text.trim(),
                      'phone': _phoneCtrl.text.trim(),
                      'email': _emailCtrl.text.trim(),
                    };
                    final prefs = await SharedPreferences.getInstance();
                    await prefs.setString('lc_profile_brand_v2', jsonEncode(next));
                    setState(() => _profileBrand = next);
                    _toast('Tus datos de contacto quedaron guardados.');
                  },
                  child: const Text('Guardar mis datos', style: TextStyle(fontWeight: FontWeight.w800)),
                ),
              ),
            ],
          ),
        ),
        if (!isIOS) ...[
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFFE3E0D6)),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Planes disponibles en Chile', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                SizedBox(height: 8),
                Text('• Primera revisión promocional: \$9.990'),
                Text('• Expediente individual por propiedad: \$19.990'),
                Text('• Plan Corredor Pro (15 locales/mes): \$49.990/mes'),
                Text('• Plan Inmobiliaria (50 locales/mes): \$119.990/mes'),
                Text('• Comparación de hasta 10 locales: \$149.990'),
              ],
            ),
          ),
        ],
        const SizedBox(height: 16),
        Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: const Color(0xFFE3E0D6)),
          ),
          child: Material(
            color: Colors.transparent,
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.privacy_tip_outlined),
                  title: const Text('Política de Privacidad'),
                  trailing: const Icon(Icons.open_in_new, size: 17),
                  onTap: () => launchUrl(Uri.parse('$kDefaultWebOrigin/privacidad.html')),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.description_outlined),
                  title: const Text('Términos de Uso'),
                  trailing: const Icon(Icons.open_in_new, size: 17),
                  onTap: () => launchUrl(Uri.parse('$kDefaultWebOrigin/terminos.html')),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.delete_forever_outlined, color: Color(0xFFDC2626)),
                  title: const Text(
                    'Eliminar mi cuenta y datos guardados',
                    style: TextStyle(color: Color(0xFFDC2626), fontWeight: FontWeight.w800),
                  ),
                  onTap: _deleteAllUserData,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _glossaryTile(String title, String body) {
    return Container(
      margin: const EdgeInsets.only(bottom: 9),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE3E0D6)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14)),
          const SizedBox(height: 4),
          Text(body, style: const TextStyle(fontSize: 12.8, color: Color(0xFF5A5850))),
        ],
      ),
    );
  }
}

const List<Map<String, String>> _communesCatalog = [
  {
    'id': 'providencia',
    'name': 'Providencia',
    'domPortal': 'https://www.providencia.cl/provi/site/edic/base/port/direccion_de_obras.html',
  },
  {
    'id': 'las_condes',
    'name': 'Las Condes',
    'domPortal': 'https://www.lascondes.cl/tramites/obras-municipales/',
  },
  {
    'id': 'santiago',
    'name': 'Santiago',
    'domPortal': 'https://www.munistgo.cl/direccion-de-obras-municipales/',
  },
  {
    'id': 'nunoa',
    'name': 'Ñuñoa',
    'domPortal': 'https://www.nunoa.cl/direccion-de-obras-municipales/',
  },
  {
    'id': 'vitacura',
    'name': 'Vitacura',
    'domPortal': 'https://vitacura.cl/tramites-y-servicios/direccion-de-obras-municipales/',
  },
];

const List<Map<String, dynamic>> _activitiesCatalog = [
  {'id': 'cafeteria', 'name': 'Cafetería o Salón de Té', 'category': 'Comida', 'needsDuct': false},
  {'id': 'restaurante', 'name': 'Restaurante con Cocina', 'category': 'Comida', 'needsDuct': true},
  {'id': 'consulta_medica', 'name': 'Consulta Médica o Dental', 'category': 'Salud', 'needsDuct': false},
  {'id': 'centro_medico', 'name': 'Centro Médico', 'category': 'Salud', 'needsDuct': false},
  {'id': 'farmacia', 'name': 'Farmacia', 'category': 'Salud', 'needsDuct': false},
  {'id': 'tienda_comercial', 'name': 'Tienda Comercial', 'category': 'Comercio', 'needsDuct': false},
  {'id': 'minimarket', 'name': 'Minimarket', 'category': 'Comercio', 'needsDuct': false},
];
