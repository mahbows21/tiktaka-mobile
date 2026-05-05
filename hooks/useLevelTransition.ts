import { useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

export const useLevelTransition = (initialLevel, initialColor, width, height) => {
  const [activeScreen, setActiveScreen] = useState('library');
  const [currentLevel, setCurrentLevel] = useState(initialLevel);
  const [activeCardColor, setActiveCardColor] = useState(initialColor);
  const [tapPos, setTapPos] = useState({ x: width / 2, y: height / 2 });

  const flipAnim = useRef(new Animated.Value(0)).current;
  const boardOpacity = useRef(new Animated.Value(0)).current;

  const loadLevel = (level, folderColor, evt, onResetEngine) => {
    const { pageX, pageY } = evt.nativeEvent;
    setTapPos({ x: pageX, y: pageY });
    setCurrentLevel(level);
    setActiveCardColor(folderColor);

    // Wipe the board clean for the new level
    if (onResetEngine) onResetEngine();

    setActiveScreen('board');
    flipAnim.setValue(0);
    boardOpacity.setValue(0);
    setTimeout(() => {
      Animated.timing(flipAnim, {
        toValue: 1, duration: 1200, easing: Easing.bezier(0.45, 0, 0.15, 1), useNativeDriver: true,
      }).start(() => {
        Animated.timing(boardOpacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      });
    }, 50);
  };

  const goBackToLibrary = () => {
    boardOpacity.setValue(0);
    Animated.timing(flipAnim, {
      toValue: 0, duration: 800, easing: Easing.bezier(0.45, 0, 0.15, 1), useNativeDriver: true,
    }).start(() => setActiveScreen('library'));
  };

  // Bundle all the complex math interpolations into one object
  const getAnimatedStyles = (boardWidth, boardHeight) => {
    const initialScale = 56 / Math.max(boardWidth, boardHeight);
    return {
      initialScale,
      flightTranslateX: flipAnim.interpolate({ inputRange: [0, 1], outputRange: [tapPos.x - width / 2, 0] }),
      flightTranslateY: flipAnim.interpolate({ inputRange: [0, 1], outputRange: [tapPos.y - height / 2, 0] }),
      flipScale: flipAnim.interpolate({ inputRange: [0, 0.35, 0.65, 1], outputRange: [initialScale, initialScale * 2.5, 1.05, 1] }),
      backRotateY: flipAnim.interpolate({ inputRange: [0, 0.35, 0.65, 1], outputRange: ['0deg', '0deg', '-180deg', '-180deg'], extrapolate: 'clamp' }),
      frontRotateY: flipAnim.interpolate({ inputRange: [0, 0.35, 0.65, 1], outputRange: ['180deg', '180deg', '0deg', '0deg'], extrapolate: 'clamp' }),
      bgOpacity: flipAnim.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
      boardOpacity
    };
  };

  return {
    activeScreen, currentLevel, activeCardColor,
    loadLevel, goBackToLibrary, getAnimatedStyles
  };
};