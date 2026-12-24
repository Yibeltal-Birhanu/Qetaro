part of 'main.dart';

// TeraHub's Ethiopian branches use Africa/Addis_Ababa (UTC+3 year-round).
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
  late Data service = widget.service;
  late List<Data> providers = widget.providers;
  late Data provider = providers.first;

  List<Data> get options => widget.original != null
      ? []
      : rows(widget.branch['services'])
            .where(
              (item) =>
                  quote(item) != null &&
                  teamFor(widget.branch, item).isNotEmpty,
            )
            .toList();

  Future<void> changeService() async {
    final next = await showModalBottomSheet<Data>(
      context: context,
      showDragHandle: true,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: gutter,
          children: [
            const Text('Choose a service', style: heading),
            gap,
            for (final item in options)
              ListTile(
                contentPadding: EdgeInsets.zero,
                selected: service['id'] == item['id'],
                title: Text(item['name']),
                subtitle: Text("${item['durationMinutes']} min"),
                trailing: Text(cost(item), style: title),
                onTap: () => Navigator.pop(ctx, item),
              ),
          ],
        ),
      ),
    );
    if (!mounted || next == null || service['id'] == next['id']) return;
    service = next;
    providers = teamFor(widget.branch, next);
    if (!providers.contains(provider)) provider = providers.first;
    refresh();
  }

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
      'serviceId': service['id'],
      'date': DateFormat('yyyy-MM-dd').format(date),
    },
  );
  void refresh() => setState(() {
    selection = null;
    times = fetch();
  });
  final address = TextEditingController();
  final addressFocus = FocusNode();
  bool addressMissing = false;
  @override
  void dispose() {
    addressFocus.dispose();
    address.dispose();
    super.dispose();
  }

  bool get homeVisit =>
      widget.business['homeVisits'] == true && widget.original == null;

  Future<void> review() async {
    if (homeVisit && address.text.trim().isEmpty) {
      setState(() => addressMissing = true);
      addressFocus.requestFocus();
      return;
    }
    FocusScope.of(context).unfocus();
    if (widget.api.user.value == null) {
      await open<bool>(context, SignIn(widget.api));
      if (!mounted || widget.api.user.value == null) return;
    }
    final when = selection!;
    final moving = widget.original != null;
    final price = quote(service);
    final paying = !moving && price != null && price.due != '0.00';
    final demo = paying && widget.business['demoPayments'] == true;
    final proceed = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      backgroundColor: ink,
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
                style: heading.copyWith(color: paper),
              ),
              gap,
              Text(
                widget.business['name'],
                style: title.copyWith(color: paper),
              ),
              Text(
                "${widget.branch['name']} · ${widget.branch['address']}",
                style: small.copyWith(color: Colors.white70),
              ),
              gap,
              Text(service['name'], style: title.copyWith(color: paper)),
              Text(
                "${provider['displayName']} · ${service['durationMinutes']} min · ${cost(service)}",
                style: small.copyWith(color: Colors.white70),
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
                color: paper,
              ),
              gap,
              if (homeVisit)
                Text(
                  'Home visit · ${address.text.trim()}',
                  style: title.copyWith(color: paper),
                ),
              Text(
                "Booking for ${widget.api.user.value?['fullName']} \u00b7 ${widget.api.user.value?['phone']}",
                style: small.copyWith(color: Colors.white70),
              ),
              if (paying) ...[
                gap,
                Text(
                  demo ? 'Test deposit (50%)' : 'Pay 50% now',
                  style: title.copyWith(color: paper),
                ),
                Text(
                  demo
                      ? 'Test ETB ${price.due}. This reserves a real appointment. No money will be collected.'
                      : 'ETB ${price.balance} due at the branch. Your time is held for up to 10 minutes. Payment confirms your appointment. If you cancel, your deposit goes to manual refund review.',
                  style: small.copyWith(color: Colors.white70),
                ),
              ],
              if (moving)
                Text(
                  'Your previous booking will be replaced.',
                  style: small.copyWith(color: Colors.white70),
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
                child: const Text(
                  'Edit selection',
                  style: TextStyle(color: paper),
                ),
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
            if (homeVisit) 'visitAddress': address.text.trim(),
            'providerId': provider['id'],
            'serviceId': service['id'],
            'branchId': widget.branch['id'],
            'idempotencyKey': key,
            if (demo) 'demoPayment': true,
            'expectedTotal': service['price'].toString(),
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
        builder: (ctx) => Dialog.fullscreen(
          backgroundColor: paper,
          child: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: TweenAnimationBuilder<double>(
                        tween: Tween(begin: 0.7, end: 1),
                        duration: const Duration(milliseconds: 420),
                        curve: Curves.easeOutBack,
                        builder: (_, value, child) =>
                            Transform.scale(scale: value, child: child),
                        child: const CircleAvatar(
                          radius: 56,
                          backgroundColor: blush,
                          child: Icon(
                            Icons.event_available_rounded,
                            size: 54,
                            color: accent,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 28),
                    Text(
                      moving ? 'Time updated' : 'Booking confirmed',
                      style: heading.copyWith(fontSize: 26),
                      textAlign: TextAlign.center,
                    ),
                    gap,
                    Text(
                      widget.business['name'],
                      style: title,
                      textAlign: TextAlign.center,
                    ),
                    Text(
                      service['name'],
                      textAlign: TextAlign.center,
                      style: small,
                    ),
                    gap,
                    panel(
                      Column(
                        children: [
                          Text(
                            "${visitTime(when)} EAT",
                            style: title,
                            textAlign: TextAlign.center,
                          ),
                          const Divider(height: 28),
                          const Text('Booking reference', style: small),
                          SelectableText(
                            receipt['reference'],
                            style: heading,
                            textAlign: TextAlign.center,
                          ),
                        ],
                      ),
                      color: fog,
                    ),
                    gap,
                    if (demo)
                      const Text(
                        'Test payment completed. No money was collected.',
                        textAlign: TextAlign.center,
                        style: small,
                      ),
                    gap,
                    FilledButton(
                      onPressed: () => Navigator.pop(ctx),
                      child: const Text('View appointments'),
                    ),
                  ],
                ),
              ),
            ),
          ),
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

  String get role => categories[widget.business['category']]?.$4 ?? 'Provider';
  Future<void> team() async {
    final chosen = await showModalBottomSheet<Data>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: gutter,
          children: [
            Text('Choose a ${role.toLowerCase()}', style: heading),
            gap,
            for (final person in providers)
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: portrait(widget.api, person),
                title: Text(person['displayName'], style: title),
                subtitle: Text(
                  [
                    person['title'],
                    person['specialty'],
                    person['bio'],
                  ].whereType<String>().where((e) => e.isNotEmpty).join(' · '),
                  style: small,
                ),
                trailing: Icon(
                  person == provider
                      ? Icons.check_circle
                      : Icons.circle_outlined,
                  color: person == provider ? accent : muted,
                ),
                onTap: () => Navigator.pop(ctx, person),
              ),
          ],
        ),
      ),
    );
    if (!mounted || chosen == null || chosen == provider) return;
    provider = chosen;
    refresh();
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !busy,
    child: Scaffold(
      appBar: AppBar(
        title: Text(
          widget.original == null ? widget.business['name'] : 'Reschedule',
        ),
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: ink,
          borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: gutter,
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(cost(service), style: title.copyWith(color: paper)),
                      Text(
                        service['name'],
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: small.copyWith(color: Colors.white70),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton(
                    style: FilledButton.styleFrom(
                      disabledBackgroundColor: Colors.white12,
                      disabledForegroundColor: Colors.white70,
                    ),
                    onPressed: selection == null || busy ? null : review,
                    child: Text(
                      busy
                          ? 'Saving…'
                          : widget.original == null
                          ? 'Continue'
                          : 'Review appointment',
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      body: IgnorePointer(
        ignoring: busy,
        child: ListView(
          padding: gutter,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(service['name'], style: heading),
                      Text(
                        "${widget.branch['name']} · ${service['durationMinutes']} min",
                        style: small,
                      ),
                    ],
                  ),
                ),
                if (options.length > 1)
                  TextButton(
                    onPressed: changeService,
                    child: const Text('Change service'),
                  ),
              ],
            ),
            gap,
            if (homeVisit) ...[
              TextField(
                controller: address,
                focusNode: addressFocus,
                onChanged: (value) {
                  if (addressMissing && value.trim().isNotEmpty) {
                    setState(() => addressMissing = false);
                  }
                },
                maxLength: 300,
                minLines: 1,
                maxLines: 3,
                textInputAction: TextInputAction.done,
                decoration: InputDecoration(
                  labelText: 'Home visit address',
                  errorText: addressMissing
                      ? 'Enter your area or a nearby landmark.'
                      : null,
                  errorMaxLines: 2,
                  hintText: 'Area, house number or landmark',
                  helperMaxLines: 3,
                  helperText:
                      "Service area · ${widget.branch['area']}. Shared only with the booked team.",
                ),
              ),
              gap,
            ],
            Text(role, style: small),
            const SizedBox(height: 7),
            panel(
              Row(
                children: [
                  portrait(widget.api, provider),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(provider['displayName'], style: title),
                        if (provider['specialty'] != null)
                          Text(provider['specialty'], style: small),
                      ],
                    ),
                  ),
                  Icon(
                    providers.length > 1
                        ? Icons.expand_more_rounded
                        : Icons.info_outline_rounded,
                    color: muted,
                  ),
                ],
              ),
              tap: team,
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
                TextButton(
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
                  child: const Text('Open calendar'),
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
          color: active ? ink : fog,
          borderRadius: BorderRadius.circular(26),
          child: InkWell(
            borderRadius: BorderRadius.circular(26),
            onTap: () {
              date = d;
              refresh();
            },
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Column(
                children: [
                  Text(
                    DateFormat('EEE').format(d),
                    style: small.copyWith(color: active ? Colors.white : muted),
                  ),
                  Text(
                    DateFormat('dd').format(d),
                    style: heading.copyWith(color: active ? Colors.white : ink),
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
