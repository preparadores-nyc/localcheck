import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../theme/localcheck_theme.dart';

/// Tarjeta 3D nativa con Mapa Satelital real (Esri World Imagery 3x3 tiles)
/// + resultados gratuitos inmediatos de validación normativa y entorno.
class SatelliteMapValidationCard extends StatelessWidget {
  final Map<String, dynamic> geoValidation;
  final Map<String, dynamic>? user;
  final VoidCallback? onRequestSignIn;

  const SatelliteMapValidationCard({
    super.key,
    required this.geoValidation,
    required this.user,
    this.onRequestSignIn,
  });

  @override
  Widget build(BuildContext context) {
    final geo = (geoValidation['geo'] as Map<String, dynamic>?) ?? {};
    final sat = (geoValidation['satellite'] as Map<String, dynamic>?) ?? {};
    final ans = (geoValidation['freeAutoAnswers'] as Map<String, dynamic>?) ?? {};
    final checks = ((geoValidation['checks'] as List?) ?? []).cast<Map<String, dynamic>>();
    final tiles = ((sat['grid3x3TileUrls'] as List?) ?? []).cast<String>();
    final lat = (geo['lat'] as num?)?.toDouble() ?? -33.4372;
    final lng = (geo['lng'] as num?)?.toDouble() ?? -70.6506;
    final level = (geoValidation['standardLevel'] as String?) ?? 'CUMPLE_PRELIMINAR';
    final tone = level == 'ALERTA_NORMATIVA'
        ? 'bad'
        : level == 'REQUIERE_REVISION'
            ? 'warn'
            : 'ok';

    return Container(
      margin: const EdgeInsets.only(top: 16, bottom: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: kCobaltBorder),
        color: kWhite,
        boxShadow: [
          BoxShadow(
            color: kCobalt.withValues(alpha: 0.12),
            blurRadius: 24,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // MAPA SATELITAL REAL (GRID 3x3 ESRI WORLD IMAGERY + PIN + BADGE)
          SizedBox(
            height: 196,
            width: double.infinity,
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (tiles.length == 9)
                  GridView.builder(
                    physics: const NeverScrollableScrollPhysics(),
                    padding: EdgeInsets.zero,
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 3,
                      childAspectRatio: 1.6,
                    ),
                    itemCount: 9,
                    itemBuilder: (_, idx) => Image.network(
                      tiles[idx],
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => Container(color: const Color(0xFFCBD5E1)),
                    ),
                  )
                else
                  Container(color: const Color(0xFFCBD5E1)),

                // Pin satelital central con efecto 3D
                Center(
                  child: Container(
                    padding: const EdgeInsets.all(6),
                    decoration: BoxDecoration(
                      color: kCobalt,
                      shape: BoxShape.circle,
                      border: Border.all(color: kWhite, width: 2.5),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.35),
                          blurRadius: 12,
                          offset: const Offset(0, 6),
                        ),
                      ],
                    ),
                    child: const Icon(Icons.location_on_rounded, color: kWhite, size: 22),
                  ),
                ),

                Positioned(
                  left: 10,
                  top: 10,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: kWhite.withValues(alpha: 0.93),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '🛰 SATÉLITE · ${lat.toStringAsFixed(4)}, ${lng.toStringAsFixed(4)}',
                      style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: kGraphite900),
                    ),
                  ),
                ),

                Positioned(
                  right: 10,
                  bottom: 10,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: kWhite,
                      foregroundColor: kCobalt,
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                      textStyle: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
                    ),
                    onPressed: () {
                      final url = (sat['googleMapsSatelliteUrl'] as String?) ??
                          'https://www.google.com/maps/@$lat,$lng,18z/data=!3m1!1e3';
                      launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
                    },
                    icon: const Icon(Icons.map_rounded, size: 15),
                    label: const Text('Google Maps Satelital'),
                  ),
                ),
              ],
            ),
          ),

          // RESULTADOS AUTOMÁTICOS GRATUITOS
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                StatusPill(label: '✓ VALIDACIÓN GRATUITA INMEDIATA', tone: tone),
                const SizedBox(height: 8),
                Text(
                  (geoValidation['headline'] as String?) ?? '',
                  style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700, color: kGraphite900),
                ),
                const SizedBox(height: 3),
                Text(
                  (geo['formattedAddress'] as String?) ?? '',
                  style: const TextStyle(fontSize: 12, color: kGraphite500),
                ),
                const SizedBox(height: 12),
                ...checks.map((c) {
                  final st = (c['status'] as String?) ?? 'INFO';
                  final bg = st == 'OK'
                      ? kEmeraldSoft
                      : st == 'ALERTA'
                          ? kRoseSoft
                          : st == 'WARN'
                              ? kAmberSoft
                              : kSurfaceSoft;
                  final bdr = st == 'OK'
                      ? kEmeraldBorder
                      : st == 'ALERTA'
                          ? kRoseBorder
                          : st == 'WARN'
                              ? kAmberBorder
                              : kBorder;
                  final ic = st == 'OK'
                      ? Icons.check_circle_rounded
                      : st == 'ALERTA'
                          ? Icons.cancel_rounded
                          : st == 'WARN'
                              ? Icons.warning_amber_rounded
                              : Icons.info_outline_rounded;
                  final icColor = st == 'OK'
                      ? kEmerald
                      : st == 'ALERTA'
                          ? kRose
                          : st == 'WARN'
                              ? kAmber
                              : kCobalt;

                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: bg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: bdr),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(ic, size: 18, color: icColor),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                (c['title'] as String?) ?? '',
                                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: kGraphite900),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                (c['detail'] as String?) ?? '',
                                style: const TextStyle(fontSize: 12, color: kGraphite700, height: 1.35),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                }),
                const Divider(),
                const SizedBox(height: 6),
                Text(
                  'Código SII sugerido: ${ans['siiCode'] ?? '479909'} (${ans['siiCategory'] ?? 'Primera Categoría'})',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: kGraphite700),
                ),
                const SizedBox(height: 6),
                if (user != null)
                  Text(
                    '✓ Guardado automáticamente en tu cuenta (${user!['email']})',
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: kEmerald),
                  )
                else if (onRequestSignIn != null)
                  TextButton.icon(
                    onPressed: onRequestSignIn,
                    icon: const Icon(Icons.cloud_done_outlined, size: 17),
                    label: const Text('Inicia sesión con Google para guardar todo en tu cuenta →'),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
