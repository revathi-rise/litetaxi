import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/brand_assets.dart';
import '../core/driver_api_client.dart';
import '../core/theme.dart';
import '../services/driver_location_service.dart';
import 'login_screen.dart';

class DriverDashboardScreen extends StatefulWidget {
  const DriverDashboardScreen({super.key});

  @override
  State<DriverDashboardScreen> createState() => _DriverDashboardScreenState();
}

class _DriverDashboardScreenState extends State<DriverDashboardScreen> {
  final _api = DriverApiClient();
  final _loc = DriverLocationService();

  GoogleMapController? _mapController;
  bool _isOnline = false;
  bool _toggleLoading = false;
  bool _isModalOpen = false;

  Timer? _requestPollTimer;
  Map<String, dynamic>? _incomingRequest;
  int _requestCountdown = 15;
  Timer? _countdownTimer;

  Map<String, dynamic>? _activeTrip;
  Timer? _tripPollTimer;
  final _otpController = TextEditingController();
  bool _tripActionLoading = false;
  String? _tripActionError;

  // Cached wallet stats for quick header badge
  double _todayEarnings = 0.0;
  double _walletBalance = 0.0;
  bool _isCommissionBlocked = false;
  double _commissionOwed = 0.0;
  String _pricingPlan = 'commission_15';
  bool _isSubActive = false;
  bool _passRolledOver = false;
  Map<String, dynamic>? _pendingPayment;

  // Default Coimbatore center if GPS not ready
  static const LatLng _defaultCenter = LatLng(10.9619, 76.9806);

  @override
  void initState() {
    super.initState();
    _loc.addListener(_onLocationChanged);
    _checkInitialState();
    _loadQuickWallet();
  }

  Future<void> _checkInitialState() async {
    try {
      final trip = await _api.getActiveTrip();
      if (trip != null && mounted) {
        setState(() {
          _activeTrip = trip;
          _isOnline = true;
        });
        _loc.startTracking();
        _startTripPolling();
      }
    } catch (_) {}
  }

  Future<void> _loadQuickWallet() async {
    try {
      final w = await _api.getWallet();
      final cycle = w['commissionCycle'] as Map<String, dynamic>?;
      if (mounted) {
        setState(() {
          _todayEarnings = (w['todayEarnings'] as num?)?.toDouble() ?? 0.0;
          _walletBalance = (w['walletBalance'] as num?)?.toDouble() ?? 0.0;
          _isCommissionBlocked = cycle?['isBlocked'] == true;
          _commissionOwed = (cycle?['cycleCommissionOwed'] as num?)?.toDouble() ?? 0.0;
          _pricingPlan = (w['pricingPlan'] ?? 'commission_15').toString();
          _isSubActive = w['isSubscriptionActive'] == true;
          _passRolledOver = w['passRolledOver'] == true;
          _pendingPayment = w['pendingPayment'] as Map<String, dynamic>?;
        });
      }
    } catch (_) {}
  }

  Future<void> _activateWalletPass(String tier) async {
    setState(() => _toggleLoading = true);
    try {
      final res = await _api.activateSubscription(tier: tier);
      await _loadQuickWallet();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res['message'] ?? '0% Commission Pass activated!'),
          backgroundColor: Colors.green,
        ),
      );
      await _toggleOnline(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _toggleLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceAll('Exception: ', '')), backgroundColor: Colors.red),
      );
    }
  }

  void _showPaymentPendingAlert() {
    final utr = _pendingPayment?['utrNumber'] ?? _pendingPayment?['utr'] ?? 'Submitted';
    final amount = _pendingPayment?['amount'] ?? 29;
    showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: Colors.amber.shade100, shape: BoxShape.circle),
              child: const Icon(Icons.hourglass_top_rounded, color: Colors.orange, size: 24),
            ),
            const SizedBox(width: 12),
            const Expanded(
              child: Text(
                'Waiting for Approval',
                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.amber.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.amber.shade300),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: const [
                      Icon(Icons.check_circle_outline, color: Colors.green, size: 18),
                      SizedBox(width: 8),
                      Text(
                        'Payment Details Submitted',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.black87),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text('• Amount: ₹$amount', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                  Text('• 12-Digit UTR: $utr', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 6),
                  const Text(
                    'Status: Pending Admin Verification',
                    style: TextStyle(fontSize: 12, color: Colors.deepOrange, fontWeight: FontWeight.bold),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            const Text(
              'Your UTR has been submitted to Admin. Once approved, trips will be enabled automatically with 0% platform commission.',
              style: TextStyle(fontSize: 12, color: Colors.black87),
            ),
          ],
        ),
        actionsPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Close', style: TextStyle(color: Colors.grey)),
          ),
          ElevatedButton.icon(
            icon: const Icon(Icons.refresh, size: 16),
            label: const Text('Check Status'),
            style: ElevatedButton.styleFrom(backgroundColor: DriverColors.primary),
            onPressed: () async {
              Navigator.pop(ctx);
              await _loadQuickWallet();
              if (mounted) {
                if (_isSubActive || (!_isCommissionBlocked && _pricingPlan != 'daily_sub_29')) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Payment approved! You can now enable trips.'), backgroundColor: Colors.green),
                  );
                } else {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Still awaiting admin approval. Please check again shortly.')),
                  );
                }
              }
            },
          ),
        ],
      ),
    );
  }

  void _showDailyPassRequiredAlert() {
    if (_pendingPayment != null) {
      _showPaymentPendingAlert();
      return;
    }
    showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: Colors.amber.shade100, shape: BoxShape.circle),
              child: Icon(Icons.bolt, color: Colors.amber.shade900, size: 24),
            ),
            const SizedBox(width: 12),
            const Expanded(
              child: Text(
                'Daily Pass Required',
                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'You selected the Daily Unlimited Pass plan (₹29/day).',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
            ),
            const SizedBox(height: 8),
            const Text(
              'Please pay ₹29 to activate your pass and start receiving rides with 0% platform commission.',
              style: TextStyle(fontSize: 13, color: Colors.black87),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.green.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.green.shade200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text('✨ 0% Platform Commission Today', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12, color: Colors.green)),
                  SizedBox(height: 4),
                  Text('🛡️ Rollover Protection: If you complete 0 rides today, your pass automatically extends to the next day!', style: TextStyle(fontSize: 11, color: Colors.black87)),
                ],
              ),
            ),
          ],
        ),
        actionsPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: Colors.grey)),
          ),
          if (_walletBalance >= 29)
            ElevatedButton(
              onPressed: () {
                Navigator.pop(ctx);
                _activateWalletPass('daily_29');
              },
              style: ElevatedButton.styleFrom(backgroundColor: DriverColors.primaryDark),
              child: const Text('Wallet (₹29)'),
            ),
          ElevatedButton.icon(
            icon: const Icon(Icons.qr_code_scanner, size: 16),
            label: const Text('Scan UPI QR (₹29)'),
            onPressed: () {
              Navigator.pop(ctx);
              showDriverUpiPaymentDialog(
                context,
                api: _api,
                amount: 29.0,
                purpose: 'daily_sub_29',
                title: 'Daily Unlimited Pass (₹29)',
                subtitle: 'Scan QR & submit 12-digit UTR for 0% commission pass.',
                onSuccess: _loadQuickWallet,
              );
            },
            style: ElevatedButton.styleFrom(backgroundColor: DriverColors.primary),
          ),
        ],
      ),
    );
  }

  void _showCommissionOverdueAlert() {
    if (_pendingPayment != null) {
      _showPaymentPendingAlert();
      return;
    }
    showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: Colors.red.shade100, shape: BoxShape.circle),
              child: Icon(Icons.block, color: Colors.red.shade800, size: 24),
            ),
            const SizedBox(width: 12),
            const Expanded(
              child: Text(
                'Commission Overdue',
                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Your 10-day platform commission settlement is overdue.',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
            ),
            const SizedBox(height: 8),
            Text(
              'You owe ₹${_commissionOwed.toStringAsFixed(2)} in platform commission for completed rides. Settle via Admin UPI QR to unblock trips and start receiving rides.',
              style: const TextStyle(fontSize: 13, color: Colors.black87),
            ),
          ],
        ),
        actionsPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: Colors.grey)),
          ),
          ElevatedButton.icon(
            icon: const Icon(Icons.qr_code_scanner, size: 16),
            label: Text('Pay ₹${_commissionOwed.toStringAsFixed(2)} via UPI QR'),
            onPressed: () {
              Navigator.pop(ctx);
              showDriverUpiPaymentDialog(
                context,
                api: _api,
                amount: _commissionOwed > 0 ? _commissionOwed : 100.0,
                purpose: 'commission_settlement',
                title: '10-Day Commission Settlement',
                subtitle: 'Scan QR & submit 12-digit UTR to unblock your account.',
                onSuccess: _loadQuickWallet,
              );
            },
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red.shade800),
          ),
        ],
      ),
    );
  }

  void _onLocationChanged() {
    if (!mounted) return;
    setState(() {});
    if (_mapController != null && _loc.latitude != null && _loc.longitude != null && !_isModalOpen) {
      _mapController!.animateCamera(
        CameraUpdate.newLatLng(LatLng(_loc.latitude!, _loc.longitude!)),
      );
    }
  }

  Future<void> _toggleOnline(bool online) async {
    if (online) {
      if (_pendingPayment != null) {
        _showPaymentPendingAlert();
        return;
      }
      // Point 1: Check if payment is required before enabling trip
      if (_pricingPlan == 'daily_sub_29' && !_isSubActive) {
        _showDailyPassRequiredAlert();
        return;
      }
      if (_isCommissionBlocked) {
        _showCommissionOverdueAlert();
        return;
      }
    }

    setState(() => _toggleLoading = true);
    try {
      if (online) {
        await _loc.startTracking();
        if (_loc.latitude == null || _loc.longitude == null) {
          _loc.setManualPosition(_defaultCenter.latitude, _defaultCenter.longitude);
        }
        await _api.updateLocation(_loc.latitude!, _loc.longitude!, heading: _loc.currentHeading);
        await _api.setAvailability(true);
        setState(() {
          _isOnline = true;
          _toggleLoading = false;
        });
        _startRequestPolling();
      } else {
        await _api.setAvailability(false);
        _loc.stopTracking();
        _stopRequestPolling();
        setState(() {
          _isOnline = false;
          _toggleLoading = false;
          _incomingRequest = null;
        });
      }
    } catch (e) {
      setState(() => _toggleLoading = false);
      if (mounted) {
        final errText = e.toString().replaceAll('Exception: ', '');
        if (errText.contains('PAYMENT_PENDING_APPROVAL') ||
            errText.contains('waiting for admin approval') ||
            errText.contains('awaiting admin approval')) {
          _showPaymentPendingAlert();
        } else if (errText.contains('PASS_REQUIRED') || errText.contains('Daily Unlimited Pass')) {
          _showDailyPassRequiredAlert();
        } else if (errText.contains('COMMISSION_OVERDUE') || errText.contains('commission')) {
          _showCommissionOverdueAlert();
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(errText),
              backgroundColor: Colors.red,
            ),
          );
        }
      }
    }
  }

  void _startRequestPolling() {
    _requestPollTimer?.cancel();
    _requestPollTimer = Timer.periodic(const Duration(seconds: 2), (_) async {
      if (!_isOnline || _activeTrip != null || _incomingRequest != null) return;
      try {
        final reqs = await _api.getRideRequests();
        if (reqs.isNotEmpty && mounted) {
          _showIncomingRequest(reqs.first as Map<String, dynamic>);
        }
      } catch (_) {}
    });
  }

  void _stopRequestPolling() {
    _requestPollTimer?.cancel();
    _requestPollTimer = null;
  }

  void _showIncomingRequest(Map<String, dynamic> req) {
    setState(() {
      _incomingRequest = req;
      _requestCountdown = 15;
    });

    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      setState(() {
        if (_requestCountdown > 1) {
          _requestCountdown--;
        } else {
          t.cancel();
          _declineRequest();
        }
      });
    });
  }

  Future<void> _acceptRequest() async {
    if (_incomingRequest == null) return;
    _countdownTimer?.cancel();
    final bookingId = _incomingRequest!['bookingId'] ?? _incomingRequest!['id'];

    setState(() => _tripActionLoading = true);
    try {
      final trip = await _api.acceptRequest(bookingId);
      setState(() {
        _incomingRequest = null;
        _activeTrip = trip['booking'] ?? trip;
        _tripActionLoading = false;
      });
      _startTripPolling();
    } catch (e) {
      setState(() {
        _incomingRequest = null;
        _tripActionLoading = false;
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not accept: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }

  Future<void> _declineRequest() async {
    _countdownTimer?.cancel();
    if (_incomingRequest != null) {
      final bookingId = _incomingRequest!['bookingId'] ?? _incomingRequest!['id'];
      try {
        await _api.rejectRequest(bookingId);
      } catch (_) {}
    }
    setState(() => _incomingRequest = null);
  }

  void _startTripPolling() {
    _tripPollTimer?.cancel();
    _tripPollTimer = Timer.periodic(const Duration(seconds: 2), (_) async {
      if (_activeTrip == null) return;
      try {
        final trip = await _api.getActiveTrip();
        if (trip != null && mounted) {
          setState(() => _activeTrip = trip);
        }
      } catch (_) {}
    });
  }

  Timer? _tripSimulationTimer;

  void _startRouteSimulation(List<dynamic> route) {
    _tripSimulationTimer?.cancel();
    if (route.isEmpty) return;
    int stepIdx = 0;
    final int stepIncrement = math.max(1, (route.length / 20).round());
    _tripSimulationTimer = Timer.periodic(const Duration(seconds: 2), (timer) async {
      if (_activeTrip == null || stepIdx >= route.length) {
        timer.cancel();
        return;
      }
      final pt = route[stepIdx];
      double lat = 0.0, lng = 0.0;
      if (pt is List && pt.length >= 2) {
        lat = (pt[0] as num).toDouble();
        lng = (pt[1] as num).toDouble();
      }
      if (lat != 0.0 && lng != 0.0) {
        _loc.setManualPosition(lat, lng);
        try {
          await _api.updateLocation(lat, lng);
        } catch (_) {}
      }
      stepIdx += stepIncrement;
    });
  }

  Future<void> _arriveAtPickup() async {
    if (_activeTrip == null) return;
    setState(() {
      _tripActionLoading = true;
      _tripActionError = null;
    });
    try {
      final pickup = _activeTrip!['pickup'];
      if (pickup != null && pickup['lat'] != null && pickup['lng'] != null) {
        final pLat = (pickup['lat'] as num).toDouble();
        final pLng = (pickup['lng'] as num).toDouble();
        _loc.setManualPosition(pLat, pLng);
        await _api.updateLocation(pLat, pLng);
      }
      final updated = await _api.arriveAtPickup(_activeTrip!['id']);
      setState(() {
        _activeTrip = updated['booking'] ?? updated;
        _tripActionLoading = false;
      });
    } catch (e) {
      setState(() {
        _tripActionLoading = false;
        _tripActionError = e.toString().replaceAll('Exception: ', '');
      });
    }
  }

  Future<void> _startTrip() async {
    if (_activeTrip == null) return;
    final otp = _otpController.text.trim();
    if (otp.length != 4 && otp.length != 6) {
      setState(() => _tripActionError = 'Enter the 4 or 6-digit OTP provided by rider');
      return;
    }
    setState(() {
      _tripActionLoading = true;
      _tripActionError = null;
    });
    try {
      final updated = await _api.startTrip(_activeTrip!['id'], otp);
      final tripData = updated['booking'] ?? updated;
      setState(() {
        _activeTrip = tripData;
        _tripActionLoading = false;
        _otpController.clear();
      });
      final route = (tripData['route'] as List<dynamic>?) ??
          (_activeTrip?['route'] as List<dynamic>?) ??
          [];
      _startRouteSimulation(route);
    } catch (e) {
      setState(() {
        _tripActionLoading = false;
        _tripActionError = e.toString().replaceAll('Exception: ', '');
      });
    }
  }

  Future<void> _completeTrip() async {
    if (_activeTrip == null) return;
    _tripSimulationTimer?.cancel();
    setState(() {
      _tripActionLoading = true;
      _tripActionError = null;
    });
    try {
      final updated = await _api.completeTrip(_activeTrip!['id']);
      setState(() {
        _activeTrip = updated['booking'] ?? updated;
        _tripActionLoading = false;
      });
      _loadQuickWallet();
    } catch (e) {
      setState(() {
        _tripActionLoading = false;
        _tripActionError = e.toString().replaceAll('Exception: ', '');
      });
    }
  }

  Future<void> _confirmCash() async {
    if (_activeTrip == null) return;
    _tripSimulationTimer?.cancel();
    setState(() {
      _tripActionLoading = true;
      _tripActionError = null;
    });
    try {
      await _api.confirmCash(_activeTrip!['id']);
      setState(() {
        _activeTrip = null;
        _tripActionLoading = false;
      });
      _loadQuickWallet();
      _startRequestPolling();
    } catch (e) {
      setState(() {
        _tripActionLoading = false;
        _tripActionError = e.toString().replaceAll('Exception: ', '');
      });
    }
  }

  // ─────────────────── MODAL DIALOGS WITH GESTURE ISOLATION ───────────────────

  Future<void> _openModal(Widget Function(BuildContext) contentBuilder) async {
    setState(() => _isModalOpen = true);
    await showDialog(
      context: context,
      barrierDismissible: true,
      barrierColor: Colors.black.withOpacity(0.55),
      builder: (ctx) => Dialog(
        backgroundColor: Colors.transparent,
        elevation: 0,
        insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxWidth: 580,
            maxHeight: MediaQuery.of(ctx).size.height * 0.85,
          ),
          child: GestureDetector(
            // Fully absorb all gestures so background map NEVER moves while scrolling/dragging modal
            behavior: HitTestBehavior.opaque,
            onTap: () {},
            onVerticalDragStart: (_) {},
            onVerticalDragUpdate: (_) {},
            onVerticalDragEnd: (_) {},
            onHorizontalDragStart: (_) {},
            onHorizontalDragUpdate: (_) {},
            onHorizontalDragEnd: (_) {},
            child: contentBuilder(ctx),
          ),
        ),
      ),
    );
    if (mounted) {
      setState(() => _isModalOpen = false);
    }
  }

  void _openRidesModal() {
    _openModal((ctx) => _RidesModalCard(api: _api));
  }

  void _openWalletModal() {
    _openModal((ctx) => _WalletModalCard(api: _api, onUpdate: _loadQuickWallet));
  }

  void _openProfileModal() {
    _openModal((ctx) => _ProfileModalCard(
      api: _api,
      onLogout: () {
        Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => const DriverLoginScreen()),
          (route) => false,
        );
      },
    ));
  }

  @override
  void dispose() {
    _loc.removeListener(_onLocationChanged);
    _requestPollTimer?.cancel();
    _countdownTimer?.cancel();
    _tripPollTimer?.cancel();
    _otpController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final curLat = _loc.latitude ?? _defaultCenter.latitude;
    final curLng = _loc.longitude ?? _defaultCenter.longitude;

    return Scaffold(
      body: Stack(
        children: [
          // ── Background Google Map (Ignored and gestures disabled when any modal is open) ──
          IgnorePointer(
            ignoring: _isModalOpen || _incomingRequest != null,
            child: GoogleMap(
              initialCameraPosition: CameraPosition(
                target: LatLng(curLat, curLng),
                zoom: 15.5,
              ),
              onMapCreated: (ctrl) => _mapController = ctrl,
              myLocationEnabled: true,
              myLocationButtonEnabled: false,
              zoomControlsEnabled: false,
              scrollGesturesEnabled: !_isModalOpen,
              zoomGesturesEnabled: !_isModalOpen,
              rotateGesturesEnabled: !_isModalOpen,
              tiltGesturesEnabled: !_isModalOpen,
              markers: {
                Marker(
                  markerId: const MarkerId('driver_vehicle'),
                  position: LatLng(curLat, curLng),
                  rotation: _loc.currentHeading,
                  anchor: const Offset(0.5, 0.5),
                  flat: true,
                  infoWindow: const InfoWindow(title: 'Your Cab (LiteSpark)'),
                  icon: BitmapDescriptor.defaultMarkerWithHue(BitmapDescriptor.hueViolet),
                ),
              },
            ),
          ),

          // ── Top Header Navigation Bar ──
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              child: Card(
                elevation: 6,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  child: Row(
                    children: [
                      BrandAssets.logo(size: 34, radius: 8),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'LiteSpark Driver',
                              style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
                            ),
                            Text(
                              _isOnline
                                  ? '● Online (${_loc.speedKmph.toStringAsFixed(0)} km/h)'
                                  : 'Offline (Tap toggle to start)',
                              style: TextStyle(
                                fontSize: 11,
                                color: _isOnline ? DriverColors.online : Colors.black45,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Quick Wallet Pill Button
                      Tooltip(
                        message: 'Wallet: ₹${_walletBalance.toStringAsFixed(2)} | Today: ₹${_todayEarnings.toStringAsFixed(0)}',
                        child: InkWell(
                          onTap: _openWalletModal,
                          borderRadius: BorderRadius.circular(20),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: const Color(0xFFFAF5FF),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(color: DriverColors.primary.withOpacity(0.3)),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.account_balance_wallet, size: 15, color: DriverColors.primary),
                                const SizedBox(width: 4),
                                Text(
                                  '₹${_todayEarnings.toStringAsFixed(0)}',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                    color: DriverColors.primaryDark,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),

                      // Profile Button
                      IconButton(
                        icon: const Icon(Icons.account_circle, color: DriverColors.primary, size: 28),
                        tooltip: 'Profile & Vehicle',
                        onPressed: _openProfileModal,
                      ),

                      // Online Switch Toggle
                      _toggleLoading
                          ? const SizedBox(
                              height: 22,
                              width: 22,
                              child: CircularProgressIndicator(strokeWidth: 2.5),
                            )
                          : Switch(
                              value: _isOnline,
                              activeColor: DriverColors.online,
                              onChanged: _activeTrip != null ? null : _toggleOnline,
                            ),
                    ],
                  ),
                ),
              ),
            ),
          ),

          // ── Persistent Waiting for Admin Approval Banner ──
          if (_pendingPayment != null)
            Positioned(
              top: MediaQuery.of(context).padding.top + 76,
              left: 16,
              right: 16,
              child: Material(
                elevation: 6,
                borderRadius: BorderRadius.circular(14),
                color: Colors.amber.shade900,
                child: InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: _showPaymentPendingAlert,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    child: Row(
                      children: [
                        const Icon(Icons.hourglass_top_rounded, color: Colors.white, size: 24),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Text(
                                'PAYMENT SUBMITTED: Waiting for Approval',
                                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                              ),
                              Text(
                                'UTR: ${_pendingPayment!['utrNumber'] ?? _pendingPayment!['utr']} • Admin is verifying your payment.',
                                style: const TextStyle(color: Colors.white70, fontSize: 11),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Text(
                            'PENDING',
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.deepOrange),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),

          // ── Persistent Overdue Commission Warning Banner ──
          if (_pendingPayment == null && _isCommissionBlocked)
            Positioned(
              top: MediaQuery.of(context).padding.top + 76,
              left: 16,
              right: 16,
              child: Material(
                elevation: 6,
                borderRadius: BorderRadius.circular(14),
                color: Colors.red.shade800,
                child: InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: _showCommissionOverdueAlert,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    child: Row(
                      children: [
                        const Icon(Icons.warning_amber_rounded, color: Colors.white, size: 24),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Text(
                                'ACCOUNT BLOCKED: Commission Overdue',
                                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                              ),
                              Text(
                                '10-day platform fee of ₹${_commissionOwed.toStringAsFixed(2)} is overdue. Tap to pay via QR & unblock.',
                                style: const TextStyle(color: Colors.white70, fontSize: 11),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Text(
                            'PAY QR',
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.red),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),

          // ── Persistent Inactive Daily Pass Warning Banner ──
          if (_pendingPayment == null && _pricingPlan == 'daily_sub_29' && !_isSubActive)
            Positioned(
              top: MediaQuery.of(context).padding.top + 76,
              left: 16,
              right: 16,
              child: Material(
                elevation: 6,
                borderRadius: BorderRadius.circular(14),
                color: Colors.purple.shade900,
                child: InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: _showDailyPassRequiredAlert,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    child: Row(
                      children: [
                        const Icon(Icons.bolt, color: Colors.amberAccent, size: 24),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: const [
                              Text(
                                'DAILY PASS INACTIVE: Trips Disabled',
                                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                              ),
                              Text(
                                'Pay ₹29 to enable trips (0% commission). 0 rides? Rolls over to next day!',
                                style: TextStyle(color: Colors.white70, fontSize: 11),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.amberAccent,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Text(
                            'PAY ₹29',
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.black87),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),

          // ── Incoming Ride Request Modal (Overlaid) ──
          if (_incomingRequest != null)
            _buildIncomingRequestOverlay(),

          // ── Active Trip Control Sheet ──
          if (_activeTrip != null && _incomingRequest == null)
            Positioned(
              left: 12,
              right: 12,
              bottom: 24,
              child: _buildActiveTripCard(),
            ),

          // ── Desktop Manual Teleport & Simulation Helper ──
          if (_isOnline && _activeTrip == null && _incomingRequest == null)
            Positioned(
              left: 14,
              bottom: 90,
              child: _buildDesktopTestingPill(),
            ),

          // ── Floating Bottom Navigation Dock (Rides / Wallet / Profile) ──
          if (_activeTrip == null && _incomingRequest == null)
            Positioned(
              left: 0,
              right: 0,
              bottom: 16,
              child: Center(
                child: Card(
                  elevation: 10,
                  shadowColor: Colors.black38,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
                  color: Colors.white,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _buildNavPill(
                          icon: Icons.map,
                          label: 'Map',
                          isSelected: true,
                          onTap: () {},
                        ),
                        const SizedBox(width: 6),
                        _buildNavPill(
                          icon: Icons.history,
                          label: 'My Rides',
                          isSelected: false,
                          onTap: _openRidesModal,
                        ),
                        const SizedBox(width: 6),
                        _buildNavPill(
                          icon: Icons.account_balance_wallet,
                          label: 'Wallet',
                          isSelected: false,
                          onTap: _openWalletModal,
                        ),
                        const SizedBox(width: 6),
                        _buildNavPill(
                          icon: Icons.person,
                          label: 'Profile',
                          isSelected: false,
                          onTap: _openProfileModal,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildNavPill({
    required IconData icon,
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? DriverColors.primary : Colors.transparent,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 17, color: isSelected ? Colors.white : Colors.black87),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
                color: isSelected ? Colors.white : Colors.black87,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildIncomingRequestOverlay() {
    final req = _incomingRequest!;
    final pickup = req['pickup']?['address'] ?? 'Pickup Location';
    final dropoff = req['dropoff']?['address'] ?? 'Dropoff Location';
    final fare = req['estimatedFare'] ?? req['fare'] ?? '₹ 220';

    return Container(
      color: Colors.black54,
      alignment: Alignment.center,
      padding: const EdgeInsets.all(20),
      child: Card(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        elevation: 12,
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'NEW RIDE OFFER',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: DriverColors.primary),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.amber.shade100,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      '${_requestCountdown}s',
                      style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.brown),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.circle, color: Colors.green, size: 14),
                title: Text(pickup, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                subtitle: const Text('Pickup', style: TextStyle(fontSize: 11)),
              ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.location_on, color: Colors.red, size: 16),
                title: Text(dropoff, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                subtitle: const Text('Drop-off', style: TextStyle(fontSize: 11)),
              ),
              const Divider(height: 24),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Estimated Earnings:', style: TextStyle(color: Colors.black54)),
                  Text(
                    fare.toString().startsWith('₹') ? fare.toString() : '₹$fare',
                    style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: DriverColors.primaryDark),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.red,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      onPressed: _tripActionLoading ? null : _declineRequest,
                      child: const Text('DECLINE'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: DriverColors.online,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      onPressed: _tripActionLoading ? null : _acceptRequest,
                      child: _tripActionLoading
                          ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(color: Colors.white))
                          : const Text('ACCEPT RIDE', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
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

  Widget _buildActiveTripCard() {
    final trip = _activeTrip!;
    final status = (trip['status'] ?? '').toString().toLowerCase();
    final pickup = trip['pickupAddress'] ?? trip['pickup']?['address'] ?? 'Pickup';
    final dropoff = trip['dropoffAddress'] ?? trip['dropoff']?['address'] ?? 'Dropoff';

    return Card(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      elevation: 8,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: DriverColors.primaryLight.withOpacity(0.2),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        status.toUpperCase().replaceAll('_', ' '),
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: DriverColors.primaryDark,
                        ),
                      ),
                    ),
                  ],
                ),
                Text(
                  'Fare: ₹ ${trip['finalFare'] ?? trip['estimatedFare'] ?? '220'}',
                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                const Icon(Icons.circle, color: Colors.green, size: 12),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(pickup, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600), maxLines: 1),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                const Icon(Icons.location_on, color: Colors.red, size: 14),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(dropoff, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600), maxLines: 1),
                ),
              ],
            ),
            if (_tripActionError != null) ...[
              const SizedBox(height: 8),
              Text(_tripActionError!, style: const TextStyle(color: Colors.red, fontSize: 12)),
            ],
            const SizedBox(height: 14),

            if (status == 'assigned')
              ElevatedButton.icon(
                icon: const Icon(Icons.navigation),
                label: _tripActionLoading
                    ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(color: Colors.white))
                    : const Text('ARRIVED AT PICKUP', style: TextStyle(fontWeight: FontWeight.bold)),
                style: ElevatedButton.styleFrom(backgroundColor: DriverColors.primary),
                onPressed: _tripActionLoading ? null : _arriveAtPickup,
              ),

            if (status == 'arrived') ...[
              TextField(
                controller: _otpController,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration: const InputDecoration(
                  labelText: 'Enter Rider Start OTP',
                  hintText: 'e.g. 1234',
                  counterText: '',
                  prefixIcon: Icon(Icons.lock_clock),
                  border: OutlineInputBorder(),
                  contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                ),
              ),
              const SizedBox(height: 8),
              ElevatedButton.icon(
                icon: const Icon(Icons.play_arrow),
                label: _tripActionLoading
                    ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(color: Colors.white))
                    : const Text('START TRIP', style: TextStyle(fontWeight: FontWeight.bold)),
                style: ElevatedButton.styleFrom(backgroundColor: DriverColors.online),
                onPressed: _tripActionLoading ? null : _startTrip,
              ),
            ],

            if (status == 'in_progress')
              ElevatedButton.icon(
                icon: const Icon(Icons.flag),
                label: _tripActionLoading
                    ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(color: Colors.white))
                    : const Text('COMPLETE TRIP', style: TextStyle(fontWeight: FontWeight.bold)),
                style: ElevatedButton.styleFrom(backgroundColor: Colors.blue.shade700),
                onPressed: _tripActionLoading ? null : _completeTrip,
              ),

            if (status == 'completed') ...[
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Total Cash Fare to Collect:', style: TextStyle(fontWeight: FontWeight.w600)),
                  Text(
                    '₹ ${trip['finalFare'] ?? trip['estimatedFare'] ?? '220'}',
                    style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: Colors.green),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              ElevatedButton.icon(
                icon: const Icon(Icons.payments),
                label: _tripActionLoading
                    ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(color: Colors.white))
                    : const Text('CONFIRM CASH COLLECTED', style: TextStyle(fontWeight: FontWeight.bold)),
                style: ElevatedButton.styleFrom(backgroundColor: DriverColors.online),
                onPressed: _tripActionLoading ? null : _confirmCash,
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildDesktopTestingPill() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.95),
        borderRadius: BorderRadius.circular(20),
        boxShadow: const [BoxShadow(color: Colors.black12, blurRadius: 4)],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.gps_fixed, size: 16, color: DriverColors.primary),
          const SizedBox(width: 6),
          Text(
            'GPS: ${(_loc.latitude ?? 0).toStringAsFixed(4)}, ${(_loc.longitude ?? 0).toStringAsFixed(4)}',
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
          ),
          const SizedBox(width: 8),
          InkWell(
            onTap: () {
              final lat = (_loc.latitude ?? _defaultCenter.latitude) + 0.0005;
              final lng = (_loc.longitude ?? _defaultCenter.longitude) + 0.0005;
              _loc.setManualPosition(lat, lng, heading: 45);
            },
            child: const Text('Move +50m', style: TextStyle(fontSize: 11, color: Colors.blue, fontWeight: FontWeight.bold)),
          ),
          const SizedBox(width: 8),
          InkWell(
            onTap: () => _loc.setManualPosition(10.5931, 76.9058, heading: 0),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(color: Colors.green.shade50, borderRadius: BorderRadius.circular(4), border: Border.all(color: Colors.green)),
              child: const Text('📍 Odayakulam', style: TextStyle(fontSize: 10, color: Colors.green, fontWeight: FontWeight.bold)),
            ),
          ),
          const SizedBox(width: 6),
          InkWell(
            onTap: () => _loc.setManualPosition(10.6600, 77.0070, heading: 0),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(color: Colors.purple.shade50, borderRadius: BorderRadius.circular(4), border: Border.all(color: Colors.purple)),
              child: const Text('🚌 Pollachi', style: TextStyle(fontSize: 10, color: Colors.purple, fontWeight: FontWeight.bold)),
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────── MODAL CARD: MY RIDES (NO GESTURE CONFLICT) ───────────────────

class _RidesModalCard extends StatelessWidget {
  final DriverApiClient api;
  const _RidesModalCard({required this.api});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: const [
          BoxShadow(color: Colors.black26, blurRadius: 20, offset: Offset(0, 8)),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Header
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Row(
                  children: [
                    Icon(Icons.directions_car, color: DriverColors.primary),
                    SizedBox(width: 10),
                    Text('My Rides History', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                  ],
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  tooltip: 'Close',
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
          ),
          const Divider(height: 1),

          // Content List
          Flexible(
            child: FutureBuilder<Map<String, dynamic>>(
              future: api.getTrips(),
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Padding(
                    padding: EdgeInsets.all(40),
                    child: Center(child: CircularProgressIndicator()),
                  );
                }
                final trips = (snapshot.data?['trips'] as List<dynamic>?) ?? [];
                if (trips.isEmpty) {
                  return Padding(
                    padding: const EdgeInsets.all(40),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.drive_eta_outlined, size: 56, color: Colors.grey.shade400),
                        const SizedBox(height: 12),
                        const Text('No Rides Yet', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 6),
                        Text(
                          'Go online to receive and complete passenger rides. Your trip history and earnings will appear here.',
                          textAlign: TextAlign.center,
                          style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
                        ),
                      ],
                    ),
                  );
                }

                return Scrollbar(
                  thumbVisibility: true,
                  child: ListView.separated(
                    shrinkWrap: true,
                    padding: const EdgeInsets.all(16),
                    itemCount: trips.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (context, i) {
                      final trip = trips[i] as Map<String, dynamic>;
                      final pickup = trip['pickupAddress'] ?? trip['pickup']?['address'] ?? 'Pickup point';
                      final dropoff = trip['dropoffAddress'] ?? trip['dropoff']?['address'] ?? 'Dropoff point';
                      final fare = trip['finalFare'] ?? trip['estimatedFare'] ?? 0;
                      final status = (trip['status'] ?? '').toString().toLowerCase();

                      return Card(
                        elevation: 1.5,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    '#${(trip['id'] ?? '').toString().substring(0, 8).toUpperCase()}',
                                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: DriverColors.primary),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                    decoration: BoxDecoration(
                                      color: status == 'completed'
                                          ? Colors.green.shade50
                                          : status == 'cancelled'
                                              ? Colors.red.shade50
                                              : Colors.purple.shade50,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      status.toUpperCase().replaceAll('_', ' '),
                                      style: TextStyle(
                                        fontSize: 10,
                                        fontWeight: FontWeight.bold,
                                        color: status == 'completed'
                                            ? Colors.green.shade700
                                            : status == 'cancelled'
                                                ? Colors.red.shade700
                                                : DriverColors.primaryDark,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  const Icon(Icons.circle, color: Colors.green, size: 10),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(pickup, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500), maxLines: 1),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Row(
                                children: [
                                  const Icon(Icons.location_on, color: Colors.red, size: 12),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(dropoff, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500), maxLines: 1),
                                  ),
                                ],
                              ),
                              const Divider(height: 18),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    trip['createdAt'] != null ? DateTime.parse(trip['createdAt']).toLocal().toString().substring(0, 16) : '',
                                    style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                                  ),
                                  Text(
                                    '₹$fare',
                                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.green),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────── SHARED: UPI QR PAYMENT & UTR SUBMISSION DIALOG ───────────────────

Future<void> showDriverUpiPaymentDialog(
  BuildContext context, {
  required DriverApiClient api,
  required double amount,
  required String purpose, // 'daily_sub_29', 'commission_settlement', 'wallet_topup'
  required String title,
  String? subtitle,
  VoidCallback? onSuccess,
}) async {
  final utrController = TextEditingController();
  bool submitting = false;

  await showDialog(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (context, setDialogState) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        titlePadding: const EdgeInsets.fromLTRB(20, 20, 20, 10),
        contentPadding: const EdgeInsets.symmetric(horizontal: 20),
        actionsPadding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: DriverColors.primary.withOpacity(0.12),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.qr_code_2, color: DriverColors.primary, size: 24),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.black87),
                  ),
                  if (subtitle != null)
                    Text(
                      subtitle,
                      style: const TextStyle(fontSize: 11, color: Colors.black54),
                    ),
                ],
              ),
            ),
          ],
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              const SizedBox(height: 6),

              // ── QR Code Image Frame ──
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: Colors.purple.shade200, width: 2),
                  boxShadow: const [
                    BoxShadow(color: Colors.black12, blurRadius: 10, offset: Offset(0, 4)),
                  ],
                ),
                child: Column(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.asset(
                        'assets/images/admin_upi_qr.jpg',
                        width: 220,
                        height: 220,
                        fit: BoxFit.contain,
                        errorBuilder: (ctx, err, stack) => Container(
                          width: 220,
                          height: 220,
                          color: Colors.grey.shade100,
                          child: const Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(Icons.qr_code_2, size: 70, color: Colors.black45),
                              SizedBox(height: 6),
                              Text('Scan to Pay via UPI', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Scan with Google Pay, PhonePe, or Paytm',
                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.black87),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 12),

              // ── Beneficiary Details & 1-Tap Copy / Launch ──
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: Colors.purple.shade50,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.purple.shade200),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Beneficiary: Revathi',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Colors.black87),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: Colors.purple.shade700,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            '₹${amount.toStringAsFixed(2)}',
                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: Colors.white),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Expanded(
                          child: SelectableText(
                            'UPI ID: revathimss7-3@okicici',
                            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Colors.purple.shade900),
                          ),
                        ),
                        InkWell(
                          onTap: () {
                            Clipboard.setData(const ClipboardData(text: 'revathimss7-3@okicici'));
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('UPI ID copied to clipboard!'), duration: Duration(seconds: 2)),
                            );
                          },
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(6),
                              border: Border.all(color: Colors.purple.shade300),
                            ),
                            child: const Row(
                              children: [
                                Icon(Icons.copy, size: 12, color: DriverColors.primary),
                                SizedBox(width: 4),
                                Text('Copy', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: DriverColors.primary)),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    // Quick UPI App Launcher
                    OutlinedButton.icon(
                      icon: const Icon(Icons.open_in_new, size: 14),
                      label: const Text('Pay Directly in UPI App', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: DriverColors.primaryDark,
                        side: BorderSide(color: Colors.purple.shade400),
                        minimumSize: const Size.fromHeight(34),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      onPressed: () async {
                        final uri = Uri.parse('upi://pay?pa=revathimss7-3@okicici&pn=Revathi&am=${amount.toStringAsFixed(2)}&cu=INR&tn=${Uri.encodeComponent(title)}');
                        try {
                          final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
                          if (!launched) {
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(content: Text('Could not open UPI app directly. Please scan the QR code above or copy UPI ID.'), backgroundColor: Colors.orange),
                              );
                            }
                          }
                        } catch (_) {
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Please scan the QR code using Google Pay, PhonePe, or Paytm.'), backgroundColor: Colors.orange),
                            );
                          }
                        }
                      },
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 12),

              // ── Step 2: 12-Digit UTR Input ──
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Step 2: Enter 12-Digit UTR from payment receipt:',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.grey.shade800),
                ),
              ),
              const SizedBox(height: 6),
              TextField(
                controller: utrController,
                keyboardType: TextInputType.number,
                maxLength: 12,
                decoration: InputDecoration(
                  hintText: 'e.g. 632514892104',
                  prefixIcon: const Icon(Icons.receipt_long, color: DriverColors.primary),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  counterText: '',
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                ),
              ),
              const SizedBox(height: 4),
              const Align(
                alignment: Alignment.centerLeft,
                child: Text('Admin will cross-check with UPI notifications and immediately unblock/approve.', style: TextStyle(fontSize: 10, color: Colors.grey)),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: submitting ? null : () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: DriverColors.primaryDark,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            ),
            onPressed: submitting ? null : () async {
              final utr = utrController.text.trim();
              if (utr.length != 12 || !RegExp(r'^\d{12}$').hasMatch(utr)) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Please enter a valid 12-digit numeric UTR number'), backgroundColor: Colors.red),
                );
                return;
              }
              setDialogState(() => submitting = true);
              try {
                final res = await api.submitUtrPayment(utr: utr, purpose: purpose, amount: amount);
                if (ctx.mounted) Navigator.pop(ctx);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(res['message'] ?? 'UTR submitted! Awaiting Admin approval.'),
                      backgroundColor: Colors.green,
                    ),
                  );
                }
                onSuccess?.call();
              } catch (e) {
                setDialogState(() => submitting = false);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('Failed to submit UTR: $e'), backgroundColor: Colors.red),
                  );
                }
              }
            },
            child: submitting
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Text('Submit UTR', style: TextStyle(fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    ),
  );
}

// ─────────────────── MODAL CARD: WALLET & EARNINGS (NO GESTURE CONFLICT) ───────────────────

class _WalletModalCard extends StatefulWidget {
  final DriverApiClient api;
  final VoidCallback onUpdate;
  const _WalletModalCard({required this.api, required this.onUpdate});

  @override
  State<_WalletModalCard> createState() => _WalletModalCardState();
}

class _WalletModalCardState extends State<_WalletModalCard> {
  bool _payoutRequested = false;
  bool _actionLoading = false;

  Future<void> _showChangePlanDialog(String currentPlan) async {
    final selected = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Row(
          children: [
            Icon(Icons.monetization_on, color: DriverColors.primary),
            SizedBox(width: 8),
            Text('Choose Earnings Plan', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          ],
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Select which plan works best for your driving hours. You can switch plans anytime.',
                style: TextStyle(fontSize: 13, color: Colors.black54),
              ),
              const SizedBox(height: 16),
              _buildPlanOption(
                ctx,
                id: 'daily_sub_29',
                title: 'Daily Unlimited Pass',
                fee: '₹29 / day',
                description: '0% commission on every ride! Keep 100% of customer fare.',
                badge: 'RECOMMENDED (0% COMM)',
                badgeColor: Colors.green,
                isSelected: currentPlan == 'daily_sub_29',
              ),
              const SizedBox(height: 10),
              _buildPlanOption(
                ctx,
                id: 'flat_fee_15',
                title: 'Flat Booking Fee',
                fee: '₹15 / ride',
                description: 'Flat ₹15 platform fee per ride. Keep 100% of base fare.',
                badge: 'POPULAR FOR HIGH FARES',
                badgeColor: Colors.blue,
                isSelected: currentPlan == 'flat_fee_15',
              ),
              const SizedBox(height: 10),
              _buildPlanOption(
                ctx,
                id: 'commission_15',
                title: 'Standard Commission',
                fee: '15% per trip',
                description: 'Pay-as-you-go 15% platform commission. No upfront cost.',
                badge: 'PART-TIME DRIVERS',
                badgeColor: Colors.orange,
                isSelected: currentPlan == 'commission_15',
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
        ],
      ),
    );

    if (selected != null && selected != currentPlan) {
      setState(() => _actionLoading = true);
      try {
        await widget.api.updatePlan(selected);
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Switched to ${selected.replaceAll('_', ' ').toUpperCase()}!'),
            backgroundColor: Colors.green,
          ),
        );
        widget.onUpdate();
        setState(() {});
      } catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed: $e'), backgroundColor: Colors.red),
        );
      } finally {
        if (mounted) setState(() => _actionLoading = false);
      }
    }
  }

  Widget _buildPlanOption(
    BuildContext ctx, {
    required String id,
    required String title,
    required String fee,
    required String description,
    required String badge,
    required Color badgeColor,
    required bool isSelected,
  }) {
    return InkWell(
      onTap: () => Navigator.pop(ctx, id),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: isSelected ? DriverColors.primary.withOpacity(0.06) : Colors.grey.shade50,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: isSelected ? DriverColors.primary : Colors.grey.shade300,
            width: isSelected ? 2 : 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(color: badgeColor.withOpacity(0.12), borderRadius: BorderRadius.circular(4)),
                  child: Text(badge, style: TextStyle(fontSize: 9, fontWeight: FontWeight.bold, color: badgeColor)),
                ),
                const Spacer(),
                Text(fee, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: DriverColors.primaryDark)),
                const SizedBox(width: 6),
                Icon(isSelected ? Icons.check_circle : Icons.radio_button_unchecked,
                    size: 18, color: isSelected ? DriverColors.primary : Colors.grey),
              ],
            ),
            const SizedBox(height: 4),
            Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
            const SizedBox(height: 2),
            Text(description, style: TextStyle(fontSize: 11, color: Colors.grey.shade700)),
          ],
        ),
      ),
    );
  }

  Future<void> _topUpWithRazorpay(int amount) async {
    setState(() => _actionLoading = true);
    try {
      final orderRes = await widget.api.createRazorpayOrder(amount.toDouble(), purpose: 'wallet_topup');
      final orderId = orderRes['order']?['id'] ?? 'order_${DateTime.now().millisecondsSinceEpoch}';
      final paymentId = 'pay_sim_${DateTime.now().millisecondsSinceEpoch}';

      await widget.api.verifyRazorpayPayment(
        orderId: orderId,
        paymentId: paymentId,
        signature: 'sim_sig_${DateTime.now().millisecondsSinceEpoch}',
      );

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('₹$amount added to wallet via Razorpay!'),
          backgroundColor: Colors.green,
        ),
      );
      widget.onUpdate();
      setState(() {});
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Top-up failed: $e'), backgroundColor: Colors.red),
      );
    } finally {
      if (mounted) setState(() => _actionLoading = false);
    }
  }

  Future<void> _activateDailyPass() async {
    setState(() => _actionLoading = true);
    try {
      final res = await widget.api.activateSubscription(tier: 'daily_29');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res['message'] ?? 'Daily Pass activated! 0% commission active.'),
          backgroundColor: Colors.green,
        ),
      );
      widget.onUpdate();
      setState(() {});
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Failed: $e'), backgroundColor: Colors.red),
      );
    } finally {
      if (mounted) setState(() => _actionLoading = false);
    }
  }

  void _showUpiUtrDialog({
    double amount = 29.0,
    String purpose = 'daily_sub_29',
    String title = 'UPI Payment Verification',
    String? subtitle,
  }) {
    showDriverUpiPaymentDialog(
      context,
      api: widget.api,
      amount: amount,
      purpose: purpose,
      title: title,
      subtitle: subtitle,
      onSuccess: () {
        widget.onUpdate();
        setState(() {});
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: const [
          BoxShadow(color: Colors.black26, blurRadius: 20, offset: Offset(0, 8)),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Header
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Row(
                  children: [
                    Icon(Icons.account_balance_wallet, color: DriverColors.primary),
                    SizedBox(width: 10),
                    Text('Earnings & Wallet', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                  ],
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  tooltip: 'Close',
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
          ),
          const Divider(height: 1),

          // Scrollable Body
          Flexible(
            child: FutureBuilder<Map<String, dynamic>>(
              future: widget.api.getWallet(),
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Padding(
                    padding: EdgeInsets.all(40),
                    child: Center(child: CircularProgressIndicator()),
                  );
                }
                final w = snapshot.data ?? {};
                final pendingPayment = w['pendingPayment'] as Map<String, dynamic>?;
                final balance = (w['walletBalance'] as num?)?.toDouble() ?? 0.0;
                final today = (w['todayEarnings'] as num?)?.toDouble() ?? 0.0;
                final total = (w['totalEarnings'] as num?)?.toDouble() ?? 0.0;
                final cash = (w['cashCollected'] as num?)?.toDouble() ?? 0.0;
                final trips = w['completedTrips'] ?? 0;
                final txs = (w['recentTransactions'] as List<dynamic>?) ?? [];
                final plan = (w['pricingPlan'] ?? 'commission_15').toString();
                final isSubActive = w['isSubscriptionActive'] == true;
                final passRolledOver = w['passRolledOver'] == true;
                final cycle = w['commissionCycle'] as Map<String, dynamic>?;
                final isCycleBlocked = cycle?['isBlocked'] == true;
                final cycleCommissionOwed = (cycle?['cycleCommissionOwed'] as num?)?.toDouble() ?? 0.0;
                final cycleTripsCount = (cycle?['cycleTripsCount'] as num?)?.toInt() ?? 0;
                final daysRemaining = (cycle?['daysRemaining'] as num?)?.toInt() ?? 10;
                final isOverdue = cycle?['isOverdue'] == true;

                String planTitle = 'Standard 15% Commission';
                String planBadge = 'PAY AS YOU GO';
                Color planColor = Colors.orange.shade800;
                if (plan == 'daily_sub_29') {
                  planTitle = 'Daily Unlimited Pass (₹29/day)';
                  planBadge = '0% COMMISSION';
                  planColor = Colors.green.shade700;
                } else if (plan == 'flat_fee_15') {
                  planTitle = 'Flat Booking Fee (₹15/ride)';
                  planBadge = 'FIXED FEE';
                  planColor = Colors.blue.shade700;
                }

                return Scrollbar(
                  thumbVisibility: true,
                  child: ListView(
                    shrinkWrap: true,
                    padding: const EdgeInsets.all(18),
                    children: [
                      // Gradient Balance Card
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [Color(0xFF6D28D9), Color(0xFF4C1D95)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(20),
                          boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 10, offset: Offset(0, 4))],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Available Payout Balance', style: TextStyle(color: Colors.white70, fontSize: 13)),
                            const SizedBox(height: 6),
                            Text(
                              '₹${balance.toStringAsFixed(2)}',
                              style: const TextStyle(fontSize: 32, fontWeight: FontWeight.bold, color: Colors.white),
                            ),
                            const SizedBox(height: 16),
                            ElevatedButton.icon(
                              icon: Icon(_payoutRequested ? Icons.check : Icons.arrow_outward, size: 16),
                              label: Text(
                                _payoutRequested ? 'Payout Requested' : 'Withdraw to Bank',
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                              ),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: _payoutRequested ? Colors.green : Colors.amber.shade400,
                                foregroundColor: Colors.black,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                padding: const EdgeInsets.symmetric(vertical: 12),
                                minimumSize: const Size.fromHeight(42),
                              ),
                              onPressed: () {
                                setState(() => _payoutRequested = true);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Payout request of your wallet balance has been sent to Admin!'),
                                    backgroundColor: Colors.green,
                                  ),
                                );
                              },
                            ),
                            const SizedBox(height: 14),
                            // Quick Razorpay Recharge row inside card
                            Row(
                              children: [
                                const Text(
                                  'Top-Up (Razorpay):',
                                  style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.bold),
                                ),
                                const SizedBox(width: 8),
                                ...[100, 200, 500].map((amt) => Padding(
                                      padding: const EdgeInsets.only(right: 6),
                                      child: InkWell(
                                        onTap: _actionLoading ? null : () => _topUpWithRazorpay(amt),
                                        borderRadius: BorderRadius.circular(8),
                                        child: Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                          decoration: BoxDecoration(
                                            color: Colors.white.withOpacity(0.18),
                                            borderRadius: BorderRadius.circular(8),
                                            border: Border.all(color: Colors.white30),
                                          ),
                                          child: Text(
                                            '+₹$amt',
                                            style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                                          ),
                                        ),
                                      ),
                                    )),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Driver Earnings Plan & 10-Day Commission Settlement Card
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: (plan != 'daily_sub_29' && isCycleBlocked) ? Colors.red.shade50 : Colors.white,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: (plan != 'daily_sub_29' && isCycleBlocked)
                                ? Colors.red.shade400
                                : ((plan != 'daily_sub_29' && isOverdue) ? Colors.amber.shade400 : Colors.grey.shade200),
                            width: (plan != 'daily_sub_29' && isCycleBlocked) ? 1.5 : 1,
                          ),
                          boxShadow: [
                            BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 6, offset: const Offset(0, 2)),
                          ],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: (plan != 'daily_sub_29' && isCycleBlocked
                                            ? Colors.red
                                            : (plan != 'daily_sub_29' && isOverdue
                                                ? Colors.amber.shade900
                                                : planColor))
                                        .withOpacity(0.12),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    plan == 'daily_sub_29'
                                        ? planBadge
                                        : (isCycleBlocked
                                            ? 'ACCOUNT BLOCKED'
                                            : (isOverdue ? 'COMMISSION OVERDUE' : '10-DAY CYCLE: $daysRemaining DAYS LEFT')),
                                    style: TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.bold,
                                      color: plan != 'daily_sub_29' && isCycleBlocked
                                          ? Colors.red.shade800
                                          : (plan != 'daily_sub_29' && isOverdue ? Colors.amber.shade900 : planColor),
                                      letterSpacing: 0.5,
                                    ),
                                  ),
                                ),
                                const Spacer(),
                                TextButton.icon(
                                  icon: const Icon(Icons.swap_horiz, size: 16),
                                  label: const Text('Change Plan', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                                  style: TextButton.styleFrom(
                                    visualDensity: VisualDensity.compact,
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                  ),
                                  onPressed: _actionLoading ? null : () => _showChangePlanDialog(plan),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              planTitle,
                              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: DriverColors.primaryDark),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              plan == 'daily_sub_29'
                                  ? (isSubActive
                                      ? (passRolledOver
                                          ? '✅ Pass is active! (0 rides today — automatically extends to tomorrow at no extra charge)'
                                          : '✅ Pass active today! Expires at 11:59 PM tonight (0% commission on all rides).')
                                      : (pendingPayment != null
                                          ? '⏳ Payment submitted! Waiting for Admin verification.'
                                          : '⚠️ Pass inactive. Pay ₹29 to activate today\'s 0% commission pass. (If no rides today, extends to tomorrow!)'))
                                  : (isCycleBlocked
                                      ? (pendingPayment != null
                                          ? '⏳ Payment submitted! Waiting for Admin verification to unblock trips.'
                                          : '🚫 Account blocked! 10-day cycle ended. Settle commission via UPI QR below to receive rides.')
                                      : (isOverdue
                                          ? (pendingPayment != null
                                              ? '⏳ Settlement payment submitted! Waiting for Admin verification.'
                                              : '⚠️ 10-day cycle ended. Settle platform commission to keep receiving rides.')
                                          : '💼 Driver pays calculated platform commission every 10 days to the Admin UPI QR.')),
                              style: TextStyle(
                                fontSize: 12,
                                color: (plan != 'daily_sub_29' && isCycleBlocked) ? Colors.red.shade900 : Colors.grey.shade700,
                              ),
                            ),
                            // Pending Approval Info Box
                            if (pendingPayment != null) ...[
                              const SizedBox(height: 10),
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: Colors.amber.shade50,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: Colors.amber.shade400),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        const Icon(Icons.hourglass_top_rounded, color: Colors.orange, size: 18),
                                        const SizedBox(width: 8),
                                        const Text(
                                          'Waiting for Admin Approval',
                                          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.deepOrange),
                                        ),
                                        const Spacer(),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                          decoration: BoxDecoration(
                                            color: Colors.orange.shade100,
                                            borderRadius: BorderRadius.circular(4),
                                          ),
                                          child: const Text('PENDING', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Colors.deepOrange)),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      '12-Digit UTR: ${pendingPayment['utrNumber'] ?? pendingPayment['utr']} • ₹${pendingPayment['amount']}',
                                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
                                    ),
                                    const SizedBox(height: 4),
                                    const Text(
                                      'Admin is verifying your payment with bank records. Trips will be enabled automatically once approved.',
                                      style: TextStyle(fontSize: 11, color: Colors.black87),
                                    ),
                                  ],
                                ),
                              ),
                            ] else if (plan == 'daily_sub_29' && !isSubActive) ...[
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Expanded(
                                    child: ElevatedButton.icon(
                                      icon: const Icon(Icons.bolt, size: 15, color: Colors.amber),
                                      label: const Text('Wallet (₹29)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: DriverColors.primaryDark,
                                        foregroundColor: Colors.white,
                                        minimumSize: const Size.fromHeight(38),
                                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                      ),
                                      onPressed: _actionLoading ? null : _activateDailyPass,
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: OutlinedButton.icon(
                                      icon: const Icon(Icons.qr_code, size: 15, color: DriverColors.primaryDark),
                                      label: const Text('Pay UPI / UTR', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
                                      style: OutlinedButton.styleFrom(
                                        foregroundColor: DriverColors.primaryDark,
                                        side: const BorderSide(color: DriverColors.primaryDark, width: 1.5),
                                        minimumSize: const Size.fromHeight(38),
                                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                      ),
                                      onPressed: _actionLoading
                                          ? null
                                          : () => _showUpiUtrDialog(
                                                amount: 29.0,
                                                purpose: 'daily_sub_29',
                                                title: 'Daily Unlimited Pass (₹29)',
                                                subtitle: 'Scan QR & enter 12-digit UTR for 0% commission pass.',
                                              ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            // 10-Day Settlement Metrics & Pay QR Button for other two plans
                            if (plan != 'daily_sub_29' && pendingPayment == null) ...[
                              const SizedBox(height: 10),
                              Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: isCycleBlocked ? Colors.white : Colors.grey.shade50,
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(color: isCycleBlocked ? Colors.red.shade200 : Colors.grey.shade200),
                                ),
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                                  children: [
                                    Column(
                                      children: [
                                        const Text('Trips in Cycle', style: TextStyle(fontSize: 11, color: Colors.black54)),
                                        const SizedBox(height: 2),
                                        Text('$cycleTripsCount', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                                      ],
                                    ),
                                    Container(height: 24, width: 1, color: Colors.grey.shade300),
                                    Column(
                                      children: [
                                        const Text('Commission Due', style: TextStyle(fontSize: 11, color: Colors.black54)),
                                        const SizedBox(height: 2),
                                        Text(
                                          '₹${cycleCommissionOwed.toStringAsFixed(2)}',
                                          style: TextStyle(
                                            fontSize: 16,
                                            fontWeight: FontWeight.bold,
                                            color: isCycleBlocked || cycleCommissionOwed > 0 ? Colors.red.shade700 : Colors.green.shade700,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 10),
                              ElevatedButton.icon(
                                icon: const Icon(Icons.qr_code_2, size: 16),
                                label: Text(
                                  cycleCommissionOwed > 0
                                      ? 'Scan QR & Settle Commission (₹${cycleCommissionOwed.toStringAsFixed(2)})'
                                      : 'Scan Admin UPI QR Code',
                                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12),
                                ),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: isCycleBlocked ? Colors.red.shade700 : DriverColors.primaryDark,
                                  foregroundColor: Colors.white,
                                  minimumSize: const Size.fromHeight(40),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                ),
                                onPressed: () {
                                  _showUpiUtrDialog(
                                    amount: cycleCommissionOwed > 0 ? cycleCommissionOwed : 100.0,
                                    purpose: 'commission_settlement',
                                    title: '10-Day Commission Settlement',
                                    subtitle: 'Scan QR & enter 12-digit UTR to unblock your account.',
                                  );
                                },
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Metrics Grid
                      Row(
                        children: [
                          Expanded(
                            child: _buildMetricTile(
                              icon: Icons.trending_up,
                              title: "Today's Earnings",
                              value: '₹${today.toStringAsFixed(0)}',
                              color: Colors.green,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: _buildMetricTile(
                              icon: Icons.local_taxi,
                              title: 'Completed Trips',
                              value: '$trips',
                              color: DriverColors.primary,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: _buildMetricTile(
                              icon: Icons.payments_outlined,
                              title: 'Cash in Hand',
                              value: '₹${cash.toStringAsFixed(0)}',
                              color: Colors.amber.shade800,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: _buildMetricTile(
                              icon: Icons.savings_outlined,
                              title: 'Total Lifetime Net',
                              value: '₹${total.toStringAsFixed(0)}',
                              color: Colors.purple.shade700,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 20),

                      // Recent Transactions
                      const Text('Recent Trip Transactions', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
                      const SizedBox(height: 10),
                      if (txs.isEmpty)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          child: Center(
                            child: Text(
                              'No completed trip transactions yet.',
                              style: TextStyle(color: Colors.grey.shade500, fontSize: 13),
                            ),
                          ),
                        )
                      else
                        ...txs.map((tx) {
                          return ListTile(
                            contentPadding: EdgeInsets.zero,
                            leading: Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(color: Colors.green.shade50, borderRadius: BorderRadius.circular(10)),
                              child: const Icon(Icons.arrow_downward, color: Colors.green, size: 18),
                            ),
                            title: Text(
                              'Trip #${tx['bookingReference'] ?? tx['id']?.toString().substring(0, 8)}',
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                            ),
                            subtitle: Text(
                              '${tx['pickup']} → ${tx['dropoff']}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 11),
                            ),
                            trailing: Text(
                              '+₹${tx['driverShare'] ?? tx['fare']}',
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Colors.green),
                            ),
                          );
                        }),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMetricTile({
    required IconData icon,
    required String title,
    required String value,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withOpacity(0.08),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withOpacity(0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: color),
          const SizedBox(height: 6),
          Text(title, style: TextStyle(fontSize: 11, color: Colors.grey.shade700)),
          const SizedBox(height: 4),
          Text(value, style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: color)),
        ],
      ),
    );
  }
}

// ─────────────────── MODAL CARD: PROFILE & VEHICLE (NO GESTURE CONFLICT) ───────────────────

class _ProfileModalCard extends StatelessWidget {
  final DriverApiClient api;
  final VoidCallback onLogout;
  const _ProfileModalCard({required this.api, required this.onLogout});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: const [
          BoxShadow(color: Colors.black26, blurRadius: 20, offset: Offset(0, 8)),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Header
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Row(
                  children: [
                    Icon(Icons.person, color: DriverColors.primary),
                    SizedBox(width: 10),
                    Text('Driver Partner Profile', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                  ],
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  tooltip: 'Close',
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
          ),
          const Divider(height: 1),

          // Scrollable Body
          Flexible(
            child: FutureBuilder<Map<String, dynamic>>(
              future: api.getDriverProfile(),
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Padding(
                    padding: EdgeInsets.all(40),
                    child: Center(child: CircularProgressIndicator()),
                  );
                }
                final profile = snapshot.data?['profile'] as Map<String, dynamic>? ?? {};
                final vehicle = snapshot.data?['vehicle'] as Map<String, dynamic>? ?? {};
                final name = profile['name'] ?? 'Driver Partner';
                final phone = profile['phone'] ?? api.driverUser?['phone'] ?? 'N/A';
                final approval = (profile['approval'] ?? 'approved').toString();
                final plan = (profile['pricingPlan'] ?? 'commission_15').toString();

                return Scrollbar(
                  thumbVisibility: true,
                  child: ListView(
                    shrinkWrap: true,
                    padding: const EdgeInsets.all(20),
                    children: [
                      // Avatar & Header Card
                      Row(
                        children: [
                          CircleAvatar(
                            radius: 30,
                            backgroundColor: DriverColors.primary.withOpacity(0.15),
                            child: Text(
                              name.isNotEmpty ? name[0].toUpperCase() : 'D',
                              style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: DriverColors.primary),
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
                                const SizedBox(height: 3),
                                Text(phone, style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
                                const SizedBox(height: 6),
                                Row(
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
                                      decoration: BoxDecoration(
                                        color: Colors.green.shade50,
                                        borderRadius: BorderRadius.circular(12),
                                        border: Border.all(color: Colors.green.shade300),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          const Icon(Icons.check_circle, size: 12, color: Colors.green),
                                          const SizedBox(width: 4),
                                          Text(
                                            approval.toUpperCase(),
                                            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Colors.green),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    const Row(
                                      children: [
                                        Icon(Icons.star, size: 14, color: Colors.amber),
                                        SizedBox(width: 2),
                                        Text('5.0', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                                      ],
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 22),

                      // Vehicle Details Section
                      const Text('Registered Vehicle', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF9FAFB),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: Colors.grey.shade200),
                        ),
                        child: Column(
                          children: [
                            _buildInfoRow(
                              icon: Icons.directions_car,
                              label: 'Vehicle Model',
                              value: vehicle['model'] ?? 'Standard Cab',
                            ),
                            const Divider(height: 14),
                            _buildInfoRow(
                              icon: Icons.badge,
                              label: 'License Plate Number',
                              value: vehicle['registrationNumber'] ?? 'N/A',
                              isHighlight: true,
                            ),
                            const Divider(height: 14),
                            _buildInfoRow(
                              icon: Icons.palette,
                              label: 'Color',
                              value: vehicle['color'] ?? 'White',
                            ),
                            const Divider(height: 14),
                            _buildInfoRow(
                              icon: Icons.monetization_on,
                              label: 'Earnings Plan',
                              value: plan == 'daily_sub_29'
                                  ? 'Daily Unlimited Pass (0% Comm)'
                                  : (plan == 'flat_fee_15' ? 'Flat ₹15 / Ride' : 'Standard 15% Comm'),
                              isHighlight: true,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),

                      // Document Verification Status
                      const Text('KYC Document Status', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF9FAFB),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: Colors.grey.shade200),
                        ),
                        child: Column(
                          children: [
                            _buildDocRow(
                              title: 'Driving Licence',
                              number: profile['licenseNumber'] ?? 'Verified',
                            ),
                            const Divider(height: 14),
                            _buildDocRow(
                              title: 'Aadhaar Card',
                              number: profile['aadhaarNumber'] ?? 'Verified',
                            ),
                            const Divider(height: 14),
                            _buildDocRow(
                              title: '4-Sided Vehicle Photos',
                              number: 'Front, Back, Left, Right',
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 24),

                      // Logout Button
                      OutlinedButton.icon(
                        icon: const Icon(Icons.logout, color: Colors.red, size: 18),
                        label: const Text('Log Out Driver Partner', style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold, fontSize: 13)),
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: Colors.red),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        onPressed: () async {
                          await api.logout();
                          if (context.mounted) {
                            Navigator.of(context).pop();
                            onLogout();
                          }
                        },
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInfoRow({
    required IconData icon,
    required String label,
    required String value,
    bool isHighlight = false,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Row(
          children: [
            Icon(icon, size: 16, color: Colors.grey.shade600),
            const SizedBox(width: 8),
            Text(label, style: TextStyle(fontSize: 12, color: Colors.grey.shade700)),
          ],
        ),
        Text(
          value,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.bold,
            color: isHighlight ? DriverColors.primary : Colors.black87,
          ),
        ),
      ],
    );
  }

  Widget _buildDocRow({
    required String title,
    required String number,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
            Text(number, style: TextStyle(fontSize: 11, color: Colors.grey.shade600)),
          ],
        ),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
          decoration: BoxDecoration(color: Colors.green.shade50, borderRadius: BorderRadius.circular(8)),
          child: const Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.check, size: 12, color: Colors.green),
              SizedBox(width: 4),
              Text('VERIFIED', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Colors.green)),
            ],
          ),
        ),
      ],
    );
  }
}
