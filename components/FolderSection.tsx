import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export const FolderSection = ({ folder, isExpanded, onToggle, onLoadLevel, width }) => {
  const expandAnim = useRef(new Animated.Value(isExpanded ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(expandAnim, {
      toValue: isExpanded ? 1 : 0,
      friction: 8,
      tension: 20,
      useNativeDriver: true,
    }).start();
  }, [isExpanded]);

  const ROW_HEIGHT = 80;
  const cardSize = 56;
  const N = folder.levels.length;
  const FOLDER_MARGIN = 20;
  const innerWidth = width - FOLDER_MARGIN * 2;

  const CLOSED_HEIGHT = 140;
  const EXPANDED_HEIGHT = CLOSED_HEIGHT + 20 + (N * ROW_HEIGHT) + 40;
  const currentHeight = isExpanded ? EXPANDED_HEIGHT : CLOSED_HEIGHT;

  const pathOpacity = expandAnim.interpolate({
    inputRange: [0.5, 1],
    outputRange: [0, 1]
  });

  return (
    <View style={[styles.folderSection, { height: currentHeight }]}>
      <TouchableOpacity
        onPress={onToggle}
        style={[styles.folderHeader, { backgroundColor: folder.color + '1A' }]}
        activeOpacity={0.8}
      >
        <Text style={[styles.folderTitle, { color: folder.color }]}>{folder.title}</Text>
      </TouchableOpacity>

      {/* Path Lines */}
      {folder.levels.map((level, i) => {
        if (i === N - 1) return null;
        const snakeX1 = Math.sin(i * 0.7) * 90;
        const snakeX2 = Math.sin((i+1) * 0.7) * 90;
        const dx = snakeX2 - snakeX1;
        const dy = ROW_HEIGHT;
        const lineLength = Math.sqrt(dx*dx + dy*dy);
        const angle = -Math.atan2(dx, dy) * (180 / Math.PI);

        const cardCenterY_i = CLOSED_HEIGHT + 10 + i * ROW_HEIGHT + cardSize / 2;
        const midY = cardCenterY_i + ROW_HEIGHT / 2;
        const lineTop = midY - (lineLength + 10) / 2;

        return (
          <Animated.View key={`line-${i}`} pointerEvents="none" style={[styles.pathLine, {
            backgroundColor: folder.color + '66',
            height: lineLength + 10,
            top: lineTop,
            left: innerWidth / 2 - 6,
            transform: [
              { translateX: (snakeX1 + snakeX2) / 2 },
              { rotate: `${angle}deg` }
            ],
            opacity: pathOpacity
          }]} />
        )
      })}

      {/* The 30 Level Cards */}
      {folder.levels.map((level, i) => {
        const centerIdx = (N - 1) / 2;
        const randomRot = Math.sin(i * 1234) * 10;
        const randomY = Math.sin(i * 4321) * 6;
        const fanRot = randomRot;
        const fanX = (i - centerIdx) * ((innerWidth * 0.85) / N);
        const fanY = 70 + randomY;

        const snakeX = Math.sin(i * 0.7) * 90;
        const snakeY = CLOSED_HEIGHT + 10 + i * ROW_HEIGHT;
        const snakeRot = 0;

        const translateX = expandAnim.interpolate({ inputRange: [0, 1], outputRange: [fanX, snakeX] });
        const translateY = expandAnim.interpolate({ inputRange: [0, 1], outputRange: [fanY, snakeY] });
        const rotate = expandAnim.interpolate({ inputRange: [0, 1], outputRange: [`${fanRot}deg`, `${snakeRot}deg`] });

        return (
          <Animated.View key={level.id} style={{
            position: 'absolute',
            left: innerWidth / 2 - cardSize / 2,
            top: 0,
            transform: [{ translateX }, { translateY }, { rotate }],
            zIndex: 100 + i,
            elevation: 10,
          }}>
            <TouchableOpacity
              style={[styles.levelBox, { backgroundColor: folder.color }]}
              activeOpacity={0.9}
              onPress={(evt) => {
                if (!isExpanded) onToggle();
                else onLoadLevel(level, folder.color, evt);
              }}
            >
              <Text style={styles.levelNumber}>{level.id}</Text>
            </TouchableOpacity>
          </Animated.View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  folderSection: { marginBottom: 20 },
  folderHeader: { paddingVertical: 10, paddingHorizontal: 15, borderRadius: 16, height: 60, alignItems: 'center', justifyContent: 'center' },
  folderTitle: { fontSize: 24, fontWeight: 'bold', fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual' },
  pathLine: { position: 'absolute', width: 12, borderRadius: 6 }, 
  levelBox: { width: 56, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)' },
  levelNumber: { fontSize: 24, color: '#FFF', fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual' },
});