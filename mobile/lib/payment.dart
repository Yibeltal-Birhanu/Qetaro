part of 'main.dart';

// Work in santim. The server always recomputes this quote before checkout.
({String due, String balance})? quote(Data service) {
  if (service['currency'] != 'ETB' || service['price'] == null) return null;
  final parts = service['price'].toString().split('.');
  final total =
      int.parse(parts.first) * 100 +
      (parts.length == 1 ? 0 : int.parse(parts.last.padRight(2, '0')));
  String money(int value) => (value / 100).toStringAsFixed(2);
  return (due: money((total + 1) ~/ 2), balance: money(total ~/ 2));
}

class Checkout extends StatefulWidget {
  final CustomerApi api;
  final Data deposit;
  final bool launch;
  const Checkout(this.api, this.deposit, {super.key, this.launch = false});
  @override
  State<Checkout> createState() => _CheckoutState();
}

class _CheckoutState extends State<Checkout> with WidgetsBindingObserver {
  late Data row = widget.deposit;
  bool checking = false;
  String? error;
  Timer? timer;
  bool get pending => row['status'] == 'PENDING';
  bool get paid => row['status'] == 'PAID';
  Duration get remaining =>
      DateTime.parse(row['expiresAt']).difference(DateTime.now());
  bool get canPay =>
      pending && remaining.inSeconds > 0 && row['checkoutUrl'] != null;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (pending) {
      timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (!pending || remaining.isNegative) timer?.cancel();
        setState(() {});
      });
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (widget.launch && canPay) {
        pay();
      } else if (!paid) {
        check();
      }
    });
  }

  @override
  void dispose() {
    timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed &&
        (pending || row['status'] == 'EXPIRED')) {
      check();
    }
  }

  Future<void> pay() async {
    try {
      if (canPay && await widget.api.openCheckout(row['checkoutUrl'])) return;
    } on Exception {
      /* allow retry below */
    }
    if (mounted) {
      setState(
        () => error = 'Could not open Chapa. Try opening checkout again.',
      );
    }
  }

  Future<void> check() async {
    if (checking) return;
    setState(() {
      checking = true;
      error = null;
    });
    try {
      final verified = await widget.api.call(
        'customer/deposits',
        body: {'id': row['id']},
      );
      if (mounted) setState(() => row = verified);
    } on Failure {
      if (mounted) {
        setState(
          () => error =
              'Payment not verified yet. If you paid, check again before making another payment.',
        );
      }
    } finally {
      if (mounted) setState(() => checking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final seconds = remaining.inSeconds.clamp(0, 600);
    final clock =
        "${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}";
    final review = row['status'] == 'REVIEW';
    return Scaffold(
      appBar: AppBar(title: const Text('Appointment payment')),
      body: SafeArea(
        child: ListView(
          padding: gutter,
          children: [
            gap,
            Center(
              child: CircleAvatar(
                radius: 44,
                backgroundColor: blush,
                child: Icon(
                  paid
                      ? Icons.check_circle
                      : review
                      ? Icons.support_agent
                      : Icons.account_balance_wallet_outlined,
                  size: 44,
                  color: accent,
                ),
              ),
            ),
            gap,
            Text(
              paid
                  ? 'Booking confirmed'
                  : review
                  ? 'Payment under review'
                  : canPay
                  ? 'Complete payment'
                  : row['status'] == 'FAILED'
                  ? 'Payment unsuccessful'
                  : 'Hold ended',
              textAlign: TextAlign.center,
              style: heading,
            ),
            gap,
            panel(
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(visitTime(row['startsAt']), style: title),
                  gap,
                  Text("50% deposit   ·   ETB ${row['amount']}", style: title),
                  if (!review)
                    Text(
                      "At the branch   ·   ETB ${row['balance']}",
                      style: small,
                    ),
                  if (paid)
                    SelectableText(
                      "Reference  ${row['reference']}",
                      style: title,
                    ),
                  if (review)
                    SelectableText("Payment ID  ${row['id']}", style: small),
                ],
              ),
              color: fog,
            ),
            gap,
            if (review)
              const Text(
                'Your payment was received. Contact TeraHub with your payment ID for refund review. Do not pay again.',
                style: small,
              )
            else if (canPay) ...[
              Text('Time left to pay   $clock', style: title),
              const Text(
                'Finish in Chapa and return here. If you already paid, check your payment below.',
                style: small,
              ),
            ] else if (!paid)
              const Text(
                'No appointment has been confirmed. If you paid, check your payment before booking again.',
                style: small,
              ),
            if (error != null)
              Text(error!, style: const TextStyle(color: Colors.red)),
            gap,
            if (!paid && !review) ...[
              FilledButton(
                onPressed: checking ? null : check,
                child: Text(checking ? 'Checking…' : 'Check payment'),
              ),
              if (canPay)
                TextButton(
                  onPressed: checking ? null : pay,
                  child: const Text('Open Chapa checkout'),
                ),
            ],
            if (paid)
              FilledButton(
                onPressed: () => Navigator.pop(context, true),
                child: const Text('View appointments'),
              )
            else
              TextButton(
                onPressed: () => Navigator.pop(context, true),
                child: const Text('Go to appointments'),
              ),
          ],
        ),
      ),
    );
  }
}
