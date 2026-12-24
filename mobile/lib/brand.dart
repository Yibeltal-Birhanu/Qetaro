part of 'main.dart';

class TeraHubLogo extends StatelessWidget {
  const TeraHubLogo({super.key, this.width = 126});
  final double width;

  @override
  Widget build(BuildContext context) => Image.asset(
    'assets/terahub.png',
    width: width,
    height: width * 220 / 835,
    semanticLabel: 'TeraHub',
  );
}

class Splash extends StatelessWidget {
  final VoidCallback done;
  const Splash(this.done, {super.key});

  @override
  Widget build(BuildContext context) => Positioned.fill(
    child: BlockSemantics(
      child: Material(
        color: const Color(0xff064b43),
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 2.4),
          duration: Duration(
            milliseconds: MediaQuery.disableAnimationsOf(context) ? 1 : 2400,
          ),
          onEnd: done,
          builder: (context, t, child) => FittedBox(
            child: SizedBox(width: 1080, height: 1920, child: _QueueMotion(t)),
          ),
        ),
      ),
    ),
  );
}

// TeraHub-Splash.html uses a centered 1080 x 1920 stage and times in seconds.
class _QueueMotion extends StatelessWidget {
  final double time;
  const _QueueMotion(this.time);

  double progress(double start, double duration) =>
      ((time - start) / duration).clamp(0, 1);
  double ease(double start, double duration) =>
      .5 - .5 * math.cos(math.pi * progress(start, duration));

  @override
  Widget build(BuildContext context) {
    final shift = ease(.94, .66);
    final scale = 2.36 - .26 * shift;
    final reveal = ease(1.19, .56);
    final v = progress(.79, .45) - 1;
    return Stack(
      children: [
        Positioned(
          left: 540 - 109 * scale,
          top: 960 - 110 * scale - 105 * shift,
          child: Transform.scale(
            scale: scale,
            alignment: Alignment.topLeft,
            child: SizedBox.square(
              dimension: 220,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  for (int i = 0; i < 3; i++) _person(i),
                  Positioned(
                    left: 125,
                    top: 117,
                    child: Transform.scale(
                      scale: 1 + 1.35 * v * v + 2.35 * v * v * v,
                      child: CustomPaint(
                        size: const Size.square(84),
                        painter: _Clock(ease(.83, 1.03)),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        Positioned(
          left: 0,
          top: 1048 + 52 * (1 - reveal),
          child: Opacity(
            opacity: reveal,
            child: Image.asset(
              'assets/splash-name.png',
              width: 1080,
              height: 300,
              excludeFromSemantics: true,
            ),
          ),
        ),
      ],
    );
  }

  Widget _person(int index) {
    final start = (2 - index) * .205;
    final remaining = math.pow(1 - progress(start, .57), 3).toDouble();
    return Positioned(
      left: -96 * remaining,
      top: 17 * remaining - 6 * math.sin(2 * math.pi * (1 - remaining)),
      child: Opacity(
        opacity: ease(start, .57 * .39),
        child: Image.asset(
          'assets/splash-$index.png',
          width: 220,
          height: 220,
          excludeFromSemantics: true,
        ),
      ),
    );
  }
}

class _Clock extends CustomPainter {
  final double turn;
  const _Clock(this.turn);
  @override
  void paint(Canvas canvas, Size size) {
    canvas.translate(42, 42);
    canvas.drawCircle(
      Offset.zero,
      42,
      Paint()..color = const Color(0xffceff82),
    );
    final stroke = Paint()
      ..color = ink
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 11;
    void hand(double degrees, double length) {
      canvas.save();
      canvas.rotate(degrees * math.pi / 180);
      canvas.drawLine(Offset.zero, Offset(0, -length), stroke);
      canvas.restore();
    }

    hand(45 + 30 * turn, 18.64);
    hand(-180 + 360 * turn, 23);
  }

  @override
  bool shouldRepaint(_Clock oldDelegate) => turn != oldDelegate.turn;
}
