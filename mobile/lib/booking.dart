part of 'main.dart';

// Qetaro's Ethiopian branches use Africa/Addis_Ababa (UTC+3 year-round).
DateTime eat(DateTime instant) => instant.toUtc().add(const Duration(hours: 3));
String visitTime(String iso) =>
    DateFormat('EEE, d MMM y  ·  h:mm a').format(eat(DateTime.parse(iso)));

class Booking extends StatefulWidget {
  final CustomerApi api;
  final Data business, branch, service;
  final List<Data> providers;
  final String? original;
  const Booking(
    this.api,
    this.business,
    this.branch,
    this.service,
    this.providers, {
    super.key,
    this.original,
  });
  @override
  State<Booking> createState() => _BookingState();
}

class _BookingState extends State<Booking> {
  late Data provider = widget.providers.first;
  final today = DateUtils.dateOnly(eat(DateTime.now()));
  late DateTime start = today;
  late DateTime date = today;
  String? selection;
  late Future<Data> times = fetch();
  bool busy = false;
  String key = bookingKey();
  Future<Data> fetch() => widget.api.call(
    "providers/${provider['id']}/availability",
    query: {
      'serviceId': widget.service['id'],
      'date': DateFormat('yyyy-MM-dd').format(date),
    },
  );
  void refresh() => setState(() {
    selection = null;
    times = fetch();
  });
  Future<void> review() async {
    if (widget.api.user.value == null) {
      await open<bool>(context, SignIn(widget.api));
      if (!mounted || widget.api.user.value == null) return;
    }
    final when = selection!;
    final moving = widget.original != null;
    final price = quote(widget.service);
    final paying = !moving && price != null && price.due != '0.00';
    final demo = paying && widget.business['demoPayments'] == true;
    final proceed = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          padding: gutter,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                moving
                    ? 'Review new time'
                    : paying
                    ? 'Your deposit'
                    : 'Review appointment',
                style: heading,
              ),
              gap,
              Text(widget.business['name'], style: title),
              Text(
                "${widget.branch['name']} · ${widget.branch['address']}",
                style: small,
              ),
              gap,
              Text(widget.service['name'], style: title),
              Text(
                "${provider['displayName']} · ${widget.service['durationMinutes']} min · ${cost(widget.service)}",
                style: small,
              ),
              gap,
              panel(
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(visitTime(when), style: title),
                    const Text('East Africa Time', style: small),
                  ],
                ),
                color: mint,
              ),
              gap,
              Text(
                "Booking for ${widget.api.user.value?['fullName']} \u00b7 ${widget.api.user.value?['phone']}",
                style: small,
              ),
              if (paying) ...[
                gap,
                Text(demo ? 'Test deposit (50%)' : 'Pay 50% now', style: title),
                Text(
                  demo
                      ? 'Test ETB ${price.due}. This reserves a real appointment. No money will be collected.'
                      : 'ETB ${price.balance} due at the branch. Your time is held for up to 10 minutes. Payment confirms your appointment. If you cancel, your deposit goes to manual refund review.',
                  style: small,
                ),
              ],
              if (moving)
                const Text(
                  'Your previous booking will be replaced.',
                  style: small,
                ),
              gap,
              FilledButton(
                onPressed: () => Navigator.pop(ctx, true),
                child: Text(
                  moving
                      ? 'Confirm new time'
                      : demo
                      ? 'Pay & confirm (test)'
                      : paying
                      ? 'Pay ETB ${price.due} with Chapa'
                      : 'Confirm booking',
                ),
              ),
              TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('Edit selection'),
              ),
            ],
          ),
        ),
      ),
    );
    if (!mounted || proceed != true) return;
    setState(() => busy = true);
    try {
      final receipt = await widget.api.call(
        moving ? 'appointments/${widget.original}/reschedule' : 'appointments',
        body: {
          'startsAt': when,
          if (!moving) ...{
            'providerId': provider['id'],
            'serviceId': widget.service['id'],
            'branchId': widget.branch['id'],
            'idempotencyKey': key,
            if (demo) 'demoPayment': true,
            'expectedTotal': widget.service['price'].toString(),
          },
        },
      );
      if (!mounted) return;
      if (receipt['deposit'] != null) {
        final deposit = receipt['deposit'] as Data;
        final done = await open<bool>(
          context,
          Checkout(widget.api, deposit, launch: true),
        );
        if (!mounted) return;
        if (done == true || deposit['status'] == 'PENDING') {
          Navigator.pop(context, true);
        } else {
          refresh();
        }
        return;
      }
      if (paying &&
          !(demo &&
              receipt['demoPayment'] == true &&
              receipt['reference'] != null)) {
        throw const Failure(
          'Could not verify your payment. Check Appointments before retrying.',
        );
      }
      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (ctx) => AlertDialog(
          icon: const Icon(Icons.check_circle, color: teal, size: 56),
          title: Text(moving ? 'Time updated' : 'Booking confirmed'),
          content: Text(
            "${widget.service['name']}\n${visitTime(when)} EAT\n\nReference  ${receipt['reference']}",
            textAlign: TextAlign.center,
          ),
          actions: [
            FilledButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('View appointments'),
            ),
          ],
        ),
      );
      if (mounted) Navigator.pop(context, true);
    } on Failure catch (e) {
      if (!mounted) return;
      notice(context, e);
      if (e.status == 409 || e.status == 422) refresh();
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !busy,
    child: Scaffold(
      appBar: AppBar(
        title: Text(widget.original == null ? 'Choose a time' : 'Reschedule'),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: gutter,
          child: FilledButton(
            onPressed: selection == null || busy ? null : review,
            child: Text(
              busy
                  ? 'Saving…'
                  : widget.original == null
                  ? 'Continue'
                  : 'Review appointment',
            ),
          ),
        ),
      ),
      body: IgnorePointer(
        ignoring: busy,
        child: ListView(
          padding: gutter,
          children: [
            Text(widget.service['name'], style: heading),
            Text(
              "${widget.business['name']} · ${widget.branch['name']}",
              style: small,
            ),
            Text(
              "${widget.service['durationMinutes']} min   ·   ${cost(widget.service)}",
              style: small,
            ),
            gap,
            Text(switch (widget.business['category']) {
              'CLINIC' => 'Practitioner',
              'BARBERSHOP' => 'Barber',
              'SPA' => 'Therapist',
              'SALON' => 'Stylist',
              _ => 'Provider',
            }, style: title),
            Wrap(
              spacing: 8,
              children: [
                for (final person in widget.providers)
                  ChoiceChip(
                    label: choiceLabel(
                      provider == person,
                      [
                        person['displayName'],
                        person['specialty'],
                      ].whereType<String>().join(' · '),
                    ),
                    selected: provider == person,
                    onSelected: (_) {
                      provider = person;
                      refresh();
                    },
                  ),
              ],
            ),
            gap,
            Row(
              children: [
                Expanded(
                  child: Text(
                    DateFormat('d MMMM y').format(date),
                    style: title,
                  ),
                ),
                IconButton(
                  tooltip: 'Open calendar',
                  onPressed: () async {
                    final chosen = await showDatePicker(
                      context: context,
                      initialDate: date,
                      currentDate: today,
                      firstDate: today,
                      lastDate: today.add(const Duration(days: 365)),
                    );
                    if (mounted && chosen != null) {
                      date = chosen;
                      start = date;
                      refresh();
                    }
                  },
                  icon: const Icon(Icons.calendar_month, color: teal),
                ),
              ],
            ),
            SingleChildScrollView(
              key: ValueKey(start),
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (
                    int i = 0;
                    i < 14 &&
                        !DateUtils.addDaysToDate(
                          start,
                          i,
                        ).isAfter(DateUtils.addDaysToDate(today, 365));
                    i++
                  )
                    day(DateUtils.addDaysToDate(start, i)),
                ],
              ),
            ),
            gap,
            const Text('Available times', style: title),
            const Text('East Africa Time (EAT)', style: small),
            gap,
            result(times, refresh, (data) {
              final slots = rows(data['slots']);
              if (slots.isEmpty) {
                return feedbackBox(switch (data['reason']) {
                  'PAUSED' || 'STALE_CALENDAR' =>
                    'Online booking is paused. Please call the branch.',
                  'NO_PROVIDER_SCHEDULE' =>
                    'This provider is off. Try another date or provider.',
                  'NO_BUSINESS_HOURS' =>
                    'The branch is closed. Choose another day.',
                  _ => 'No times available. Try another date.',
                }, icon: Icons.event_busy);
              }
              return Wrap(
                spacing: 7,
                runSpacing: 3,
                children: [
                  for (final slot in slots)
                    ChoiceChip(
                      label: choiceLabel(
                        selection == slot['startsAt'],
                        DateFormat(
                          'h:mm a',
                        ).format(eat(DateTime.parse(slot['startsAt']))),
                      ),
                      selected: selection == slot['startsAt'],
                      onSelected: (_) => setState(() {
                        if (selection != slot['startsAt']) key = bookingKey();
                        selection = slot['startsAt'];
                      }),
                    ),
                ],
              );
            }),
          ],
        ),
      ),
    ),
  );
  Widget day(DateTime d) {
    final active = DateUtils.isSameDay(d, date);
    return Semantics(
      selected: active,
      button: true,
      label: DateFormat.yMMMMd().format(d),
      child: Padding(
        padding: const EdgeInsets.only(right: 8),
        child: Material(
          color: active ? pine : Colors.white,
          borderRadius: BorderRadius.circular(16),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () {
              date = d;
              refresh();
            },
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 14),
              child: Column(
                children: [
                  Text(
                    DateFormat('EEE').format(d),
                    style: small.copyWith(color: active ? Colors.white : muted),
                  ),
                  Text(
                    DateFormat('dd').format(d),
                    style: heading.copyWith(
                      color: active ? Colors.white : pine,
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
}
