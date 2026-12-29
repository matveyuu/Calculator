import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView,
  Animated, Easing, ScrollView, Vibration, PanResponder,
  useWindowDimensions,
} from 'react-native';

const MAX_DIGITS = 15;
const MAX_DECIMALS = 8;
const ROWS = 5;

function formatNumber(n) {
  if (n === 'Ошибка' || n === null || n === undefined) return n;
  const str = String(n);
  if (str.includes('.')) {
    const [int, dec] = str.split('.');
    return int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + '.' + dec;
  }
  return str.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function countDigits(str) {
  return str.replace(/[^0-9]/g, '').length;
}

function is666(val) {
  const s = String(val).replace(/\s/g, '');
  return s === '666';
}

function CalcButton({ label, onPress, style, textStyle, wide, isBlue, btnHeight }) {
  const scale = useRef(new Animated.Value(1)).current;
  const glow = useRef(new Animated.Value(0)).current;

  const pressIn = () => {
    Vibration.vibrate(12);
    Animated.parallel([
      Animated.timing(scale, { toValue: 0.9, duration: 70, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(glow, { toValue: 1, duration: 70, useNativeDriver: true }),
    ]).start();
  };

  const pressOut = () => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  };

  const glowOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.85] });

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPressIn={pressIn}
      onPressOut={pressOut}
      onPress={onPress}
      style={[styles.buttonWrap, wide && styles.wide, { height: btnHeight }]}
    >
      <Animated.View style={[styles.button, style, { transform: [{ scale }] }]}>
        <Animated.View pointerEvents="none" style={[styles.glassHighlight, { opacity: glowOpacity }]} />
        {isBlue && <Animated.View pointerEvents="none" style={[styles.innerGlow, { opacity: glowOpacity }]} />}
        <Text style={[styles.buttonText, textStyle]}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function SnowLayer({ screenW, screenH, count }) {
  const flakes = useRef(
    Array.from({ length: count }).map((_, idx) => ({
      x: (screenW / count) * idx + Math.random() * 20,
      y: -20 - Math.random() * screenH,
      size: 3 + Math.random() * 5,
      speed: 0.4 + Math.random() * 0.6,
      sway: 4 + Math.random() * 8,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.35 + Math.random() * 0.45,
      animY: new Animated.Value(0),
      animX: new Animated.Value(0),
    }))
  ).current;

  useEffect(() => {
    let raf; let last = Date.now(); let frame = 0;
    const tick = () => {
      frame++;
      const now = Date.now();
      const dt = (now - last) / 16.67;
      last = now;
      if (frame % 3 === 0) {
        flakes.forEach((f) => {
          f.y += f.speed * dt * 3;
          if (f.y >= screenH - 10) { f.y = -20; f.x = Math.random() * screenW; }
          const swayX = Math.sin((now / 1000) * 1.1 + f.phase) * f.sway;
          f.animY.setValue(f.y);
          f.animX.setValue(swayX);
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [screenW, screenH]);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 1 }]}>
      {flakes.map((f, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', top: 0, left: f.x,
            width: f.size, height: f.size, borderRadius: f.size / 2,
            backgroundColor: '#fff', opacity: f.opacity,
            transform: [{ translateY: f.animY }, { translateX: f.animX }],
          }}
        />
      ))}
    </View>
  );
}

function BackgroundOrbs({ screenW }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 0 }]}>
      <View style={[styles.orbBlue, { width: screenW * 0.7, height: screenW * 0.7, borderRadius: screenW * 0.35 }]} />
      <View style={[styles.orbPurple, { width: screenW * 0.55, height: screenW * 0.55, borderRadius: screenW * 0.275 }]} />
      <View style={[styles.orbCyan, { width: screenW * 0.5, height: screenW * 0.5, borderRadius: screenW * 0.25 }]} />
    </View>
  );
}

export default function App() {
  const { width: screenW, height: screenH } = useWindowDimensions();

  const SNOW_COUNT = useMemo(() => (screenW < 360 ? 8 : screenW < 420 ? 12 : 14), [screenW]);
  const btnHeight = useMemo(() => Math.max(62, Math.min(84, screenH * 0.095)), [screenH]);
  const drawerWidth = useMemo(() => Math.min(screenW * 0.78, 380), [screenW]);
  const buttonsBlockHeight = useMemo(() => btnHeight * ROWS + 14 * (ROWS - 1) + 16, [btnHeight]);

  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [liveResult, setLiveResult] = useState('');
  const [prev, setPrev] = useState(null);
  const [op, setOp] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [history, setHistory] = useState([]);

  const [drawerVisible, setDrawerVisible] = useState(false);
  const drawerAnim = useRef(new Animated.Value(0)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;
  const displayScale = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const bloodPulse = useRef(new Animated.Value(0)).current;

  const displayIs666 = is666(display);
  const liveIs666 = is666(liveResult.replace(/[^0-9]/g, ''));

  useEffect(() => {
    let anim;
    if (displayIs666 || liveIs666) {
      bloodPulse.setValue(0);
      anim = Animated.loop(
        Animated.sequence([
          Animated.timing(bloodPulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(bloodPulse, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        ])
      );
      anim.start();
    } else {
      bloodPulse.stopAnimation();
      bloodPulse.setValue(0);
    }
    return () => { if (anim) anim.stop(); bloodPulse.setValue(0); };
  }, [displayIs666, liveIs666]);

  const openDrawer = () => {
    if (drawerVisible) return;
    setDrawerVisible(true);
    Vibration.vibrate(8);
    Animated.parallel([
      Animated.timing(drawerAnim, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(overlayAnim, { toValue: 1, duration: 280, useNativeDriver: true }),
    ]).start();
  };

  const closeDrawer = () => {
    if (!drawerVisible) return;
    setDrawerVisible(false);
    Animated.parallel([
      Animated.timing(drawerAnim, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(overlayAnim, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  };

  const toggleDrawer = () => {
    if (drawerVisible) closeDrawer(); else openDrawer();
  };

  // Открытие свайпом вправо (по зоне над кнопками)
  const edgePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        g.dx > 25 && Math.abs(g.dy) < 40 && !drawerVisible,
      onPanResponderRelease: (_, g) => { if (g.dx > 40) openDrawer(); },
    })
  ).current;

  // Закрытие свайпом влево — по всему экрану, когда история открыта
  const closePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        drawerVisible && g.dx < -25 && Math.abs(g.dy) < 80,
      onPanResponderRelease: (_, g) => { if (g.dx < -60) closeDrawer(); },
    })
  ).current;

  const pulseDisplay = () => {
    Animated.sequence([
      Animated.timing(displayScale, { toValue: 0.97, duration: 55, useNativeDriver: true }),
      Animated.spring(displayScale, { toValue: 1, friction: 6, useNativeDriver: true }),
    ]).start();
  };

  const animateResult = () => {
    displayScale.setValue(0.86);
    glowAnim.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(displayScale, { toValue: 1.07, duration: 150, easing: Easing.out(Easing.back(1.8)), useNativeDriver: true }),
        Animated.spring(displayScale, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 150, useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 550, useNativeDriver: false }),
      ]),
    ]).start();
  };

  const calculate = (a, b, operator) => {
    switch (operator) {
      case '+': return a + b;
      case '−': return a - b;
      case '×': return a * b;
      case '÷': return b === 0 ? 'Ошибка' : a / b;
      default: return b;
    }
  };

  const updateLive = (prevVal, operator, currentStr) => {
    if (prevVal === null || !operator) { setLiveResult(''); return; }
    const current = parseFloat(currentStr);
    if (isNaN(current)) { setLiveResult(''); return; }
    const res = calculate(prevVal, current, operator);
    setLiveResult(res === 'Ошибка' ? 'Ошибка' : `= ${formatNumber(res)}`);
  };

  const inputDigit = (d) => {
    if (waiting) {
      pulseDisplay(); setDisplay(d); setWaiting(false); updateLive(prev, op, d); return;
    }
    if (countDigits(display) >= MAX_DIGITS) return;
    pulseDisplay();
    const newDisplay = display === '0' ? d : display + d;
    setDisplay(newDisplay);
    updateLive(prev, op, newDisplay);
  };

  const inputDot = () => {
    if (waiting) {
      pulseDisplay(); setDisplay('0.'); setWaiting(false); updateLive(prev, op, '0.'); return;
    }
    if (display.includes('.')) return;
    if (countDigits(display) >= MAX_DIGITS) return;
    const decPart = display.split('.')[1] || '';
    if (decPart.length >= MAX_DECIMALS) return;
    pulseDisplay();
    const newDisplay = display + '.';
    setDisplay(newDisplay);
    updateLive(prev, op, newDisplay);
  };

  const backspace = () => {
    pulseDisplay();
    const newDisplay = display.length <= 1 || display === 'Ошибка' ? '0' : display.slice(0, -1);
    setDisplay(newDisplay);
    updateLive(prev, op, newDisplay);
  };

  const clear = () => {
    pulseDisplay();
    setDisplay('0'); setExpression(''); setLiveResult('');
    setPrev(null); setOp(null); setWaiting(false);
  };

  const percent = () => {
    pulseDisplay();
    const val = parseFloat(display);
    if (isNaN(val)) return;
    const newDisplay = String(val / 100);
    setDisplay(newDisplay);
    updateLive(prev, op, newDisplay);
  };

  const chooseOp = (nextOp) => {
    const current = parseFloat(display);
    if (prev !== null && op && !waiting) {
      const result = calculate(prev, current, op);
      if (result === 'Ошибка') {
        setDisplay('Ошибка'); setExpression(''); setLiveResult('');
        setPrev(null); setOp(null); setWaiting(true); return;
      }
      setPrev(result); setDisplay(String(result));
      setExpression(`${formatNumber(result)} ${nextOp}`);
    } else {
      setPrev(current);
      setExpression(`${formatNumber(current)} ${nextOp}`);
    }
    setOp(nextOp); setLiveResult(''); setWaiting(true);
  };

  const equals = () => {
    if (prev === null || !op) return;
    const current = parseFloat(display);
    const result = calculate(prev, current, op);
    if (result === 'Ошибка') {
      setDisplay('Ошибка'); setExpression(''); setLiveResult('');
      setPrev(null); setOp(null); setWaiting(true); return;
    }
    const fullExpr = `${formatNumber(prev)} ${op} ${formatNumber(current)} = ${formatNumber(result)}`;
    const now = new Date();
    const timeLabel = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    setHistory((h) => [{ expr: fullExpr, result: String(result), time: timeLabel, id: Date.now().toString() }, ...h].slice(0, 100));

    setExpression(''); setLiveResult('');
    setDisplay(String(result)); setPrev(null); setOp(null); setWaiting(true);

    animateResult();
  };

  const translateX = drawerAnim.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth, 0] });
  const overlayOpacity = overlayAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.65] });
  const displayGlow = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 38] });

  const expressionDisplay = expression
    ? waiting ? expression : `${expression} ${formatNumber(display)}`
    : '';

  const displayFont = useMemo(() => Math.max(48, Math.min(84, screenW * 0.2)), [screenW]);

  const bloodColor = bloodPulse.interpolate({ inputRange: [0, 1], outputRange: ['#ff1a1a', '#ff7b7b'] });
  const bloodGlow = bloodPulse.interpolate({ inputRange: [0, 1], outputRange: [16, 40] });

  return (
    <SafeAreaView style={styles.container} {...closePan.panHandlers}>
      <BackgroundOrbs screenW={screenW} />
      <SnowLayer screenW={screenW} screenH={screenH} count={SNOW_COUNT} />

      <View style={[styles.swipeZone, { bottom: buttonsBlockHeight }]} {...edgePan.panHandlers} />

      <View style={styles.topBar}>
        <Text style={styles.title}>Калькулятор</Text>
        <TouchableOpacity onPress={toggleDrawer} style={styles.historyBtn}>
          <Text style={styles.historyIcon}>{drawerVisible ? '✕' : '🕘'}</Text>
        </TouchableOpacity>
      </View>

      <Animated.View style={[styles.displayBox, { transform: [{ scale: displayScale }] }]}>
        {expressionDisplay !== '' ? (
          <>
            <Text style={[styles.expressionText, { fontSize: displayFont * 0.55 }]} numberOfLines={1} adjustsFontSizeToFit>
              {expressionDisplay}
            </Text>
            {liveResult !== '' && (
              liveIs666 ? (
                <Animated.Text
                  style={[
                    styles.liveResultText,
                    {
                      fontSize: displayFont * 0.38,
                      color: bloodColor,
                      textShadowColor: '#ff0000',
                      textShadowRadius: bloodGlow,
                    },
                  ]}
                >
                  {liveResult}
                </Animated.Text>
              ) : (
                <Text style={[styles.liveResultText, { fontSize: displayFont * 0.38 }]}>{liveResult}</Text>
              )
            )}
          </>
        ) : (
          displayIs666 ? (
            <Animated.Text
              style={[
                styles.display,
                {
                  fontSize: displayFont,
                  color: bloodColor,
                  textShadowColor: '#ff0000',
                  textShadowRadius: bloodGlow,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.4}
            >
              {formatNumber(display)}
            </Animated.Text>
          ) : (
            <Animated.Text
              style={[styles.display, { fontSize: displayFont, textShadowRadius: displayGlow }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.4}
            >
              {formatNumber(display)}
            </Animated.Text>
          )
        )}
      </Animated.View>

      <View style={styles.row}>
        <CalcButton label="AC" onPress={clear} style={styles.darkBtn} textStyle={styles.blueText} btnHeight={btnHeight} />
        <CalcButton label="⌫" onPress={backspace} style={styles.darkBtn} textStyle={styles.blueText} btnHeight={btnHeight} />
        <CalcButton label="%" onPress={percent} style={styles.darkBtn} textStyle={styles.blueText} btnHeight={btnHeight} />
        <CalcButton label="÷" onPress={() => chooseOp('÷')} style={styles.blueBtn} textStyle={styles.whiteText} isBlue btnHeight={btnHeight} />
      </View>

      <View style={styles.row}>
        <CalcButton label="7" onPress={() => inputDigit('7')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="8" onPress={() => inputDigit('8')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="9" onPress={() => inputDigit('9')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="×" onPress={() => chooseOp('×')} style={styles.blueBtn} textStyle={styles.whiteText} isBlue btnHeight={btnHeight} />
      </View>

      <View style={styles.row}>
        <CalcButton label="4" onPress={() => inputDigit('4')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="5" onPress={() => inputDigit('5')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="6" onPress={() => inputDigit('6')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="−" onPress={() => chooseOp('−')} style={styles.blueBtn} textStyle={styles.whiteText} isBlue btnHeight={btnHeight} />
      </View>

      <View style={styles.row}>
        <CalcButton label="1" onPress={() => inputDigit('1')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="2" onPress={() => inputDigit('2')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="3" onPress={() => inputDigit('3')} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="+" onPress={() => chooseOp('+')} style={styles.blueBtn} textStyle={styles.whiteText} isBlue btnHeight={btnHeight} />
      </View>

      <View style={styles.row}>
        <CalcButton label="0" onPress={() => inputDigit('0')} style={styles.darkBtn} textStyle={styles.whiteText} wide btnHeight={btnHeight} />
        <CalcButton label="." onPress={inputDot} style={styles.darkBtn} textStyle={styles.whiteText} btnHeight={btnHeight} />
        <CalcButton label="=" onPress={equals} style={styles.equalsBtn} textStyle={styles.whiteText} isBlue btnHeight={btnHeight} />
      </View>

      <Animated.View
        pointerEvents={drawerVisible ? 'auto' : 'none'}
        style={[StyleSheet.absoluteFill, styles.overlay, { opacity: overlayOpacity }]}
      >
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={closeDrawer} activeOpacity={1} />
      </Animated.View>

      <Animated.View
        style={[styles.drawer, { width: drawerWidth, transform: [{ translateX }] }]}
        {...closePan.panHandlers}
      >
        <Text style={styles.historyTitle}>История вычислений</Text>
        <View style={styles.titleLine} />

        <ScrollView showsVerticalScrollIndicator={false}>
          {history.length === 0 ? (
            <Text style={styles.emptyText}>Пока пусто. Посчитай что-нибудь!</Text>
          ) : (
            history.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.historyItem}
                onPress={() => { setDisplay(item.result); closeDrawer(); }}
              >
                <Text style={styles.historyExpr}>{item.expr}</Text>
                <Text style={styles.historyTime}>{item.time}</Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050508', justifyContent: 'flex-end', padding: 16 },
  orbBlue: { position: 'absolute', backgroundColor: 'rgba(0,122,255,0.18)', top: -120, right: -100 },
  orbPurple: { position: 'absolute', backgroundColor: 'rgba(120,60,255,0.14)', top: 180, left: -120 },
  orbCyan: { position: 'absolute', backgroundColor: 'rgba(0,200,255,0.10)', bottom: 120, right: -80 },
  swipeZone: { position: 'absolute', top: 0, left: 0, width: '65%', zIndex: 5 },
  topBar: { position: 'absolute', top: 16, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 },
  title: { color: '#fff', fontSize: 18, fontWeight: '600', letterSpacing: 0.5 },
  historyBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  historyIcon: { fontSize: 18 },
  displayBox: { justifyContent: 'flex-end', alignItems: 'flex-end', paddingHorizontal: 10, paddingBottom: 20, minHeight: 140 },
  expressionText: { color: '#c8d6ff', fontWeight: '300', textAlign: 'right' },
  liveResultText: { color: '#7f8fb8', fontWeight: '300', marginTop: 4, textAlign: 'right' },
  display: { color: '#fff', fontWeight: '200', textShadowColor: 'rgba(80,150,255,0.7)', textShadowOffset: { width: 0, height: 0 } },
  row: { flexDirection: 'row', marginBottom: 14 },
  buttonWrap: { flex: 1, marginHorizontal: 5 },
  wide: { flex: 2 },
  button: { flex: 1, borderRadius: 39, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', backgroundColor: 'rgba(22,22,26,0.95)', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 8, overflow: 'hidden' },
  glassHighlight: { position: 'absolute', top: 2, left: 8, right: 8, height: '45%', borderRadius: 39, backgroundColor: 'rgba(255,255,255,0.14)' },
  innerGlow: { position: 'absolute', bottom: -10, left: 10, right: 10, height: 40, borderRadius: 20, backgroundColor: 'rgba(120,190,255,0.35)' },
  darkBtn: { backgroundColor: 'rgba(22,22,26,0.95)', borderColor: 'rgba(255,255,255,0.08)' },
  blueBtn: { backgroundColor: 'rgba(0,122,255,0.92)', borderColor: 'rgba(120,190,255,0.55)', shadowColor: '#0a84ff', shadowOpacity: 0.65, shadowRadius: 16 },
  equalsBtn: { backgroundColor: 'rgba(0,140,255,1)', borderColor: 'rgba(160,220,255,0.8)', shadowColor: '#0a84ff', shadowOpacity: 0.85, shadowRadius: 20 },
  buttonText: { fontSize: 32, fontWeight: '500' },
  whiteText: { color: '#fff' },
  blueText: { color: '#4da3ff' },
  overlay: { backgroundColor: '#000', zIndex: 15 },
  drawer: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: '#0e0e12', borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.1)', padding: 20, paddingTop: 50, zIndex: 20, borderTopRightRadius: 24, borderBottomRightRadius: 24 },
  historyTitle: { color: '#4da3ff', fontSize: 18, fontWeight: '700', marginBottom: 8, textShadowColor: 'rgba(80,150,255,0.6)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10 },
  titleLine: { height: 1, backgroundColor: 'rgba(77,163,255,0.35)', marginBottom: 12 },
  emptyText: { color: '#888', fontSize: 15, textAlign: 'center', paddingVertical: 30 },
  historyItem: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1e1e24' },
  historyExpr: { color: '#fff', fontSize: 17 },
  historyTime: { color: '#666', fontSize: 12, marginTop: 2 },
}); 
