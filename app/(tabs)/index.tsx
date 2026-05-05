import React, { useState } from 'react';
import {
  Animated, LayoutAnimation,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  useWindowDimensions,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import levels from '../../assets/levels.json';

import { FolderSection } from '../../components/FolderSection';
import { GameBoard } from '../../components/GameBoard';
import { Colors } from '../../constants/theme';
import { useGameEngine } from '../../hooks/useGameEngine';
import { useLevelTransition } from '../../hooks/useLevelTransition';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const mockLevels30 = Array.from({ length: 30 }).map((_, i) => ({
  ...levels[i % levels.length], id: i + 1
}));

const folders = [
  { id: 'mini', title: 'Mini Puzzles', color: Colors.folderMini, levels: mockLevels30 },
  { id: 'small', title: 'Small Puzzles', color: Colors.folderSmall, levels: mockLevels30 },
];

export default function Index() {
  const { width, height } = useWindowDimensions();
  const [expandedFolder, setExpandedFolder] = useState(null);

  // --- 1. TRANSITION & ANIMATION STATE ---
  const transition = useLevelTransition(levels[0], Colors.folderMini, width, height);

  // --- 2. BOARD MEASUREMENTS ---
  const board = transition.currentLevel?.board || [];
  const rows = board.length;
  const cols = rows > 0 ? board[0].length : 1;
  const cellSize = Math.floor((width * 0.96) / cols);
  const boardWidth = cols * cellSize || width * 0.96; 
  const boardHeight = rows * cellSize || width * 0.96;

  // --- 3. GAME ENGINE LOGIC ---
  const engine = useGameEngine(transition.currentLevel, board, cellSize, rows, cols);

  // --- 4. ANIMATED STYLES ---
  const animStyles = transition.getAnimatedStyles(boardWidth, boardHeight);

  const toggleFolder = (folderId) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedFolder(prev => prev === folderId ? null : folderId);
  };

  const handleLoadLevel = (level, folderColor, evt) => {
    transition.loadLevel(level, folderColor, evt, engine.resetGame);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.background }]}>
        <ScrollView style={styles.libraryList} contentContainerStyle={styles.libraryListContent}>
          <Text style={styles.libraryTitle}>Library</Text>
          {folders.map(folder => (
            <FolderSection key={folder.id} folder={folder} width={width} isExpanded={expandedFolder === folder.id} onToggle={() => toggleFolder(folder.id)} onLoadLevel={handleLoadLevel} />
          ))}
        </ScrollView>
      </View>

      {transition.activeScreen === 'board' && (
        <View style={StyleSheet.absoluteFill}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.white, opacity: animStyles.bgOpacity }]} />
          
          <Animated.View style={[styles.header, { opacity: animStyles.bgOpacity, marginTop: Platform.OS === 'android' ? StatusBar.currentHeight : 20 }]}>
            <TouchableOpacity onPress={transition.goBackToLibrary} style={styles.libraryButton}><Text style={styles.headerButton}>Library</Text></TouchableOpacity>
            <Text style={[styles.title, engine.isSolved && { color: Colors.pathSolved }]}>{engine.isSolved ? 'SOLVED!' : 'WAYMAKER'}</Text>
            <View style={{ width: 60 }} />
          </Animated.View>

          <Animated.View style={{
            position: 'absolute', left: width / 2 - boardWidth / 2, top: height / 2 - boardHeight / 2, width: boardWidth, height: boardHeight,
            transform: [{ translateX: animStyles.flightTranslateX }, { translateY: animStyles.flightTranslateY }, { scale: animStyles.flipScale }],
          }}>
            <Animated.View style={[styles.cardSide, { backgroundColor: transition.activeCardColor, borderRadius: 16 / animStyles.initialScale, transform: [{ perspective: 1500 }, { rotateY: animStyles.backRotateY }] }]}>
              <Text style={[styles.cardBackNumber, { fontSize: 30 / animStyles.initialScale }]}>{transition.currentLevel.id}</Text>
            </Animated.View>

            <Animated.View style={[styles.cardSide, { backgroundColor: Colors.white, transform: [{ perspective: 1500 }, { rotateY: animStyles.frontRotateY }] }]}>
              <View
                style={{ width: boardWidth, height: boardHeight, position: 'relative' }}
                onStartShouldSetResponder={() => true}
                onResponderGrant={engine.handleTouchStart}
                onResponderMove={engine.handleTouchMove}
                onResponderRelease={engine.handleTouchEnd}
              >
                <Animated.View style={{ flex: 1, opacity: animStyles.boardOpacity }}>
                  <GameBoard 
                    board={board}
                    cellSize={cellSize}
                    shadeParity={engine.shadeParity}
                    highlightedShape={engine.highlightedShape}
                    userXs={engine.userXs}
                    borderSegments={engine.borderSegments}
                    userPaths={engine.userPaths}
                    allPathSegments={engine.allPathSegments}
                    redWalls={engine.redWalls}
                    pathColor={engine.pathColor}
                    isVoidOrTerm={engine.isVoidOrTerm}
                    isExtVoid={engine.isExtVoid}
                    isTerminal={engine.isTerminal}
                    isPathable={engine.isPathable}
                  />
                </Animated.View>
              </View>
            </Animated.View>
          </Animated.View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  libraryList: { flex: 1 },
  libraryListContent: { padding: 20, paddingBottom: 100 },
  libraryTitle: { 
    fontSize: 36, 
    fontWeight: 'bold', 
    marginBottom: 20, 
    marginTop: 40,        // Moves it down away from the camera/notch
    textAlign: 'center',  // Centers the text perfectly
    fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual' 
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: 60, zIndex: 10 },
  libraryButton: { padding: 10, backgroundColor: 'rgba(0,0,0,0.05)', borderRadius: 12 },
  headerButton: { fontSize: 16, fontWeight: '600' },
  title: { fontSize: 24, fontWeight: 'bold', fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual' },
  cardSide: { position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', alignItems: 'center', justifyContent: 'center' },
  cardBackNumber: { color: Colors.white, fontWeight: 'bold', fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual' },
});