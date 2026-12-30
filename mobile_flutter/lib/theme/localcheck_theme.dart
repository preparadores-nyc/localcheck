import 'dart:math' as math;
import 'package:flutter/material.dart';

// Soft-contrast Pure White + Warm Graphite + Pastel Executive Palette (Trimix Philosophy)
const Color kWhite = Color(0xFFFFFFFF);
const Color kSurfaceSoft = Color(0xFFF8FAFC);
const Color kMutedBg = Color(0xFFF4F4F5);
const Color kBorder = Color(0xFFE2E8F0);
const Color kBorderSoft = Color(0xFFDBE4F0);
const Color kGraphite900 = Color(0xFF18181B);
const Color kGraphite700 = Color(0xFF3F3F46);
const Color kGraphite500 = Color(0xFF71717A);

const Color kCobalt = Color(0xFF2563EB);
const Color kCobaltSoft = Color(0xFFEFF6FF);
const Color kCobaltBorder = Color(0xFFBFDBFE);

const Color kEmerald = Color(0xFF059669);
const Color kEmeraldSoft = Color(0xFFECFDF5);
const Color kEmeraldBorder = Color(0xFFA7F3D0);

const Color kAmber = Color(0xFFD97706);
const Color kAmberSoft = Color(0xFFFFFBEB);
const Color kAmberBorder = Color(0xFFFDE68A);

const Color kRose = Color(0xFFE11D48);
const Color kRoseSoft = Color(0xFFFFF1F2);
const Color kRoseBorder = Color(0xFFFECDD3);

const Color kIndigo = Color(0xFF4F46E5);

const String kWhatsappUrl =
    'https://wa.me/56944532346?text=Hola%20equipo%20LOCALCHECK%2C%20necesito%20asesor%C3%ADa%20con%20mi%20direcci%C3%B3n%20o%20patente.';
const String kAdminEmail = 'msepulvedavargass@gmail.com';

ThemeData buildLocalCheckTheme() {
  return ThemeData(
    useMaterial3: true,
    scaffoldBackgroundColor: kWhite,
    colorScheme: const ColorScheme.light(
      primary: kGraphite900,
      onPrimary: kWhite,
      secondary: kCobalt,
      onSecondary: kWhite,
      surface: kWhite,
      onSurface: kGraphite900,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: kWhite,
      foregroundColor: kGraphite900,
      elevation: 0,
      scrolledUnderElevation: 0.5,
      surfaceTintColor: Colors.transparent,
    ),
    dividerTheme: const DividerThemeData(color: kBorder, thickness: 1, space: 1),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: kWhite,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: kBorder),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: kBorder),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: kCobalt, width: 1.5),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: kGraphite900,
        foregroundColor: kWhite,
        elevation: 0,
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: kGraphite900,
        side: const BorderSide(color: kBorder),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        textStyle: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w500),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: kWhite,
      surfaceTintColor: Colors.transparent,
      indicatorColor: kCobaltSoft,
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final active = states.contains(WidgetState.selected);
        return TextStyle(
          fontSize: 11.5,
          fontWeight: active ? FontWeight.w600 : FontWeight.w500,
          color: active ? kCobalt : kGraphite500,
        );
      }),
    ),
  );
}

class StatusPill extends StatelessWidget {
  final String label;
  final String tone; // ok | warn | bad | neutral | info

  const StatusPill({super.key, required this.label, this.tone = 'neutral'});

  @override
  Widget build(BuildContext context) {
    Color bg = kMutedBg;
    Color fg = kGraphite700;
    Color border = kBorder;
    if (tone == 'ok') {
      bg = kEmeraldSoft;
      fg = const Color(0xFF065F46);
      border = kEmeraldBorder;
    } else if (tone == 'warn') {
      bg = kAmberSoft;
      fg = const Color(0xFF92400E);
      border = kAmberBorder;
    } else if (tone == 'bad') {
      bg = kRoseSoft;
      fg = const Color(0xFF9F1239);
      border = kRoseBorder;
    } else if (tone == 'info') {
      bg = kCobaltSoft;
      fg = const Color(0xFF1E40AF);
      border = kCobaltBorder;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: border),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: fg),
      ),
    );
  }
}

class Soft3DPortalCard extends StatelessWidget {
  final String eyebrow;
  final String title;
  final String description;
  final String ctaLabel;
  final String footerHint;
  final IconData icon;
  final Color accentColor;
  final Color softBg;
  final Color borderColor;
  final VoidCallback onTap;

  const Soft3DPortalCard({
    super.key,
    required this.eyebrow,
    required this.title,
    required this.description,
    required this.ctaLabel,
    required this.footerHint,
    required this.icon,
    required this.accentColor,
    required this.softBg,
    required this.borderColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: borderColor),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [kWhite, kSurfaceSoft, softBg],
            ),
            boxShadow: [
              BoxShadow(
                color: accentColor.withValues(alpha: 0.10),
                blurRadius: 24,
                offset: const Offset(0, 12),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: BoxDecoration(
                      color: softBg,
                      borderRadius: BorderRadius.circular(13),
                      border: Border.all(color: borderColor),
                      boxShadow: [
                        BoxShadow(
                          color: accentColor.withValues(alpha: 0.18),
                          blurRadius: 12,
                          offset: const Offset(0, 6),
                        ),
                      ],
                    ),
                    child: Icon(icon, color: accentColor, size: 24),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      eyebrow,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1.2,
                        color: accentColor,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Text(
                title,
                style: const TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.w700,
                  color: kGraphite900,
                  letterSpacing: -0.3,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                description,
                style: const TextStyle(fontSize: 13.5, color: kGraphite700, height: 1.45),
              ),
              const SizedBox(height: 16),
              Divider(color: borderColor.withValues(alpha: 0.7)),
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Text(
                      footerHint,
                      style: const TextStyle(fontSize: 12, color: kGraphite500),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 8),
                    decoration: BoxDecoration(
                      color: kGraphite900,
                      borderRadius: BorderRadius.circular(9),
                    ),
                    child: Text(
                      ctaLabel,
                      style: const TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: kWhite,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Soft-contrast 3D isometric animated architectural preview (no harsh dark contrast)
class Soft3DIsoBanner extends StatefulWidget {
  const Soft3DIsoBanner({super.key});

  @override
  State<Soft3DIsoBanner> createState() => _Soft3DIsoBannerState();
}

class _Soft3DIsoBannerState extends State<Soft3DIsoBanner>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(seconds: 7))..repeat();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 158,
      width: double.infinity,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: kBorderSoft),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFFFFFF), Color(0xFFF1F5F9), Color(0xFFEFF6FF)],
        ),
      ),
      child: Stack(
        children: [
          AnimatedBuilder(
            animation: _ctrl,
            builder: (_, __) => CustomPaint(
              size: const Size(double.infinity, 158),
              painter: _SoftIsoCityPainter(_ctrl.value),
            ),
          ),
          Positioned(
            left: 14,
            top: 12,
            child: StatusPill(label: '346 COMUNAS · CHILE', tone: 'info'),
          ),
          Positioned(
            right: 14,
            bottom: 12,
            child: StatusPill(label: 'IA + NORMATIVA VIGENTE', tone: 'ok'),
          ),
        ],
      ),
    );
  }
}

class _SoftIsoCityPainter extends CustomPainter {
  final double phase;
  _SoftIsoCityPainter(this.phase);

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width * 0.5;
    final cy = size.height * 0.72;
    final bob = math.sin(phase * math.pi * 2) * 3.5;

    // Subtle isometric grid lines
    final gridPaint = Paint()
      ..color = const Color(0xFF94A3B8).withValues(alpha: 0.22)
      ..strokeWidth = 1;
    for (int i = -3; i <= 3; i++) {
      canvas.drawLine(
        Offset(cx - 110 + i * 24, cy + 28 - i * 11),
        Offset(cx + 110 + i * 24, cy - 42 - i * 11),
        gridPaint,
      );
    }

    // 3 soft 3D isometric architectural blocks (pastel cobalt, emerald, indigo)
    _drawBlock(canvas, cx - 72, cy - 6 + bob * 0.5, 36, 46, const Color(0xFF93C5FD), const Color(0xFF3B82F6), const Color(0xFF1D4ED8));
    _drawBlock(canvas, cx, cy + 4 - bob, 44, 68, const Color(0xFF6EE7B7), const Color(0xFF10B981), const Color(0xFF047857));
    _drawBlock(canvas, cx + 74, cy - 8 + bob * 0.7, 36, 54, const Color(0xFFC7D2FE), const Color(0xFF6366F1), const Color(0xFF4338CA));
  }

  void _drawBlock(Canvas canvas, double x, double y, double w, double h, Color topC, Color leftC, Color rightC) {
    final hw = w / 2;
    final isoY = hw * 0.5;

    final topPath = Path()
      ..moveTo(x, y - h - isoY)
      ..lineTo(x + hw, y - h)
      ..lineTo(x, y - h + isoY)
      ..lineTo(x - hw, y - h)
      ..close();

    final leftPath = Path()
      ..moveTo(x - hw, y - h)
      ..lineTo(x, y - h + isoY)
      ..lineTo(x, y + isoY)
      ..lineTo(x - hw, y)
      ..close();

    final rightPath = Path()
      ..moveTo(x + hw, y - h)
      ..lineTo(x, y - h + isoY)
      ..lineTo(x, y + isoY)
      ..lineTo(x + hw, y)
      ..close();

    canvas.drawPath(leftPath, Paint()..color = leftC.withValues(alpha: 0.78));
    canvas.drawPath(rightPath, Paint()..color = rightC.withValues(alpha: 0.72));
    canvas.drawPath(topPath, Paint()..color = topC.withValues(alpha: 0.92));
  }

  @override
  bool shouldRepaint(covariant _SoftIsoCityPainter oldDelegate) => oldDelegate.phase != phase;
}
