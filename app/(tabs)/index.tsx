import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  StyleSheet, View, SafeAreaView, Text, useWindowDimensions, 
  TouchableOpacity, ScrollView, Platform, StatusBar, 
  Animated, LayoutAnimation, UIManager, Easing 
} from 'react-native';
import levels from '../../assets/levels.json';

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ==========================================
// MOCK FOLDERS UNTIL MINER IS UPDATED
// ==========================================
const mockLevels30 = Array.from({ length: 30 }).map((_, i) => ({
  ...levels[i % levels.length],
  id: i + 1
}));

const folders = [
  { id: 'mini', title: 'Mini Puzzles', color: '#FF4757', levels: mockLevels30 },
  { id: 'small', title: 'Small Puzzles', color: '#FFA502', levels: mockLevels30 },
];

// ==========================================
// FOLDER COMPONENT (NATIVE 60FPS ANIMATION)
// ==========================================
const FolderSection = ({ folder, isExpanded, onToggle, onLoadLevel, width }) => {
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

// ==========================================
// MAIN APP COMPONENT
// ==========================================
export default function Index() {
  const [currentLevel, setCurrentLevel] = useState(levels[0]);
  const { width, height } = useWindowDimensions();
  
  const board = currentLevel?.board || [];
  const hints = currentLevel?.hints || {};
  const rows = board.length;
  const cols = rows > 0 ? board[0].length : 1;

  const cellSize = Math.floor((width * 0.96) / cols);
  const boardWidth = cols * cellSize || width * 0.96; // Fallback to prevent NaN
  const boardHeight = rows * cellSize || width * 0.96; 

  const [activeScreen, setActiveScreen] = useState('library'); 
  const [expandedFolder, setExpandedFolder] = useState(null); 
  const [activeCardColor, setActiveCardColor] = useState('#FF4757'); 
  const [tapPos, setTapPos] = useState({ x: width / 2, y: height / 2 }); 
  
  const [highlightedShape, setHighlightedShape] = useState(null);
  const [userXs, setUserXs] = useState(new Set());
  const [redWalls, setRedWalls] = useState(new Set()); 
  const [userPaths, setUserPaths] = useState([]);
  const pathsRef = useRef([]);

  const flipAnim = useRef(new Animated.Value(0)).current;
  const boardOpacity = useRef(new Animated.Value(0)).current;

  // Hint parsing...
  const termStartPath = hints.terminal_start || [];
  const termEndPath = hints.terminal_end || [];
  const logicHookPath = hints.logic_hook || [];
  const termStart = termStartPath.length > 0 ? termStartPath[0] : null;
  const termEnd = termEndPath.length > 0 ? termEndPath[termEndPath.length - 1] : null;

  const toggleFolder = (folderId) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedFolder(prev => prev === folderId ? null : folderId);
  };

  const loadLevel = (level, folderColor, evt) => {
    const { pageX, pageY } = evt.nativeEvent;
    setTapPos({ x: pageX, y: pageY });
    
    setCurrentLevel(level);
    setActiveCardColor(folderColor);
    setUserPaths([]); pathsRef.current = []; setUserXs(new Set()); setRedWalls(new Set()); setHighlightedShape(null);
    
    setActiveScreen('board');
    flipAnim.setValue(0);
    boardOpacity.setValue(0); // Ensure board is hidden to start
    
    // WAIT 50ms for the heavy React render to finish invisibly before animating
    setTimeout(() => {
      // 1. Do the slow, beautiful flip
      Animated.timing(flipAnim, {
        toValue: 1,
        duration: 1200, // Slower flip so you can appreciate the animation
        easing: Easing.bezier(0.45, 0, 0.15, 1),
        useNativeDriver: true,
      }).start(() => {
        // 2. Once settled, fade the puzzle in
        Animated.timing(boardOpacity, {
          toValue: 1,
          duration: 300, 
          useNativeDriver: true,
        }).start();
      });
    }, 50);
  };

  const goBackToLibrary = () => {
    boardOpacity.setValue(0); // Instantly hide the complex grid
    Animated.timing(flipAnim, {
      toValue: 0,
      duration: 800,
      easing: Easing.bezier(0.45, 0, 0.15, 1),
      useNativeDriver: true,
    }).start(() => {
      setActiveScreen('library');
    });
  };

  // --- GAME LOGIC ---
  const allPathSegments = useMemo(() => {
    return [
      termStartPath.map(([r, c]) => `${r},${c}`),
      termEndPath.map(([r, c]) => `${r},${c}`),
      logicHookPath.map(([r, c]) => `${r},${c}`)
    ].filter(seg => seg.length > 0);
  }, [termStartPath, termEndPath, logicHookPath]);

  const solutionEdges = useMemo(() => {
    const edges = new Set();
    const sol = currentLevel?.solution || currentLevel?.hints?.solution || [];
    const processSegment = (seg) => {
      for (let i = 0; i < seg.length - 1; i++) {
        const [a, b] = [seg[i], seg[i+1]].sort();
        edges.add(`${a}|${b}`);
      }
    };
    if (sol.length > 0) {
      if (Array.isArray(sol[0])) sol.forEach(processSegment);
      else processSegment(sol); 
    }
    return edges;
  }, [currentLevel]);

  const currentEdges = useMemo(() => {
    const edges = new Set();
    const allSegs = [...allPathSegments, ...userPaths];
    allSegs.forEach(seg => {
      for (let i = 0; i < seg.length - 1; i++) {
        const [a, b] = [seg[i], seg[i+1]].sort();
        edges.add(`${a}|${b}`);
      }
    });
    return edges;
  }, [userPaths, allPathSegments]);

  const isSolved = useMemo(() => {
    if (solutionEdges.size === 0) return false; 
    if (solutionEdges.size !== currentEdges.size) return false;
    for (let edge of currentEdges) {
      if (!solutionEdges.has(edge)) return false;
    }
    return true;
  }, [solutionEdges, currentEdges]);

  const pathColor = isSolved ? '#34C759' : '#007AFF';

  const isTerminal = (r, c) => {
    if (!termStart && !termEnd) return false;
    if (termStart && termStart[0] === r && termStart[1] === c) return true;
    if (termEnd && termEnd[0] === r && termEnd[1] === c) return true;
    return false;
  };

  const isVoidOrTerm = (val) => val === -99 || val === 'V';

  const exteriorVoids = useMemo(() => {
    const ext = new Set();
    if (!board.length) return ext;
    const queue = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) {
          if (isVoidOrTerm(board[r][c])) {
            ext.add(`${r},${c}`);
            queue.push([r, c]);
          }
        }
      }
    }
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          if (isVoidOrTerm(board[nr][nc]) && !ext.has(`${nr},${nc}`)) {
            ext.add(`${nr},${nc}`);
            queue.push([nr, nc]);
          }
        }
      }
    }
    return ext;
  }, [board]);

  const isExtVoid = (r, c) => exteriorVoids.has(`${r},${c}`);

  const shadeParity = useMemo(() => {
    const parity = {};
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const val = board[r][c];
        if (!isVoidOrTerm(val)) {
          const pairId = Math.floor(val / 2);
          if (parity[pairId] === undefined) parity[pairId] = pairId % 2; 
        }
      }
    }
    return parity;
  }, [board]);

  const isPathable = (r, c, dr, dc) => {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return false;
    if (isExtVoid(nr, nc) && !isTerminal(nr, nc)) return false;
    if (isVoidOrTerm(board[nr][nc]) && !isTerminal(nr, nc)) return false;
    return true; 
  };

  const isAdjStr = (s1, s2) => {
    const [r1, c1] = s1.split(',').map(Number);
    const [r2, c2] = s2.split(',').map(Number);
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  };

  const getTotalEdges = (cellStr, testActiveSeg, activeIdx) => {
    let count = 0;
    const countEdges = (seg) => {
      for (let i = 0; i < seg.length; i++) {
        if (seg[i] === cellStr) {
          if (i > 0 && isAdjStr(seg[i - 1], seg[i])) count++;
          if (i < seg.length - 1 && isAdjStr(seg[i + 1], seg[i])) count++;
        }
      }
    };
    allPathSegments.forEach(countEdges);
    userPaths.forEach((seg, idx) => {
      if (idx !== activeIdx) countEdges(seg);
    });
    if (testActiveSeg) countEdges(testActiveSeg);
    return count;
  };

  const getPathConnections = (r, c) => {
    const conns = { top: false, bottom: false, left: false, right: false };
    const segs = [...allPathSegments, ...userPaths];
    segs.forEach(seg => {
      for (let i = 0; i < seg.length; i++) {
        if (seg[i] === `${r},${c}`) {
          if (i > 0) {
            const [pr, pc] = seg[i - 1].split(',').map(Number);
            if (Math.abs(pr - r) + Math.abs(pc - c) === 1) {
              if (pr < r) conns.top = true; if (pr > r) conns.bottom = true;
              if (pc < c) conns.left = true; if (pc > c) conns.right = true;
            }
          }
          if (i < seg.length - 1) {
            const [nr, nc] = seg[i + 1].split(',').map(Number);
            if (Math.abs(nr - r) + Math.abs(nc - c) === 1) {
              if (nr < r) conns.top = true; if (nr > r) conns.bottom = true;
              if (nc < c) conns.left = true; if (nc > c) conns.right = true;
            }
          }
        }
      }
    });
    return conns;
  };

  const isCellInAnyPath = (r, c) => {
    const key = `${r},${c}`;
    if (userPaths.some(seg => seg.includes(key))) return true;
    return allPathSegments.some(seg => seg.includes(key));
  };

  const doesPathCross = (r1, c1, r2, c2) => {
    const s1 = `${r1},${c1}`;
    const s2 = `${r2},${c2}`;
    const segs = [...allPathSegments, ...userPaths];
    for (const seg of segs) {
      for (let i = 0; i < seg.length - 1; i++) {
        if ((seg[i] === s1 && seg[i+1] === s2) || (seg[i] === s2 && seg[i+1] === s1)) {
          return true;
        }
      }
    }
    return false;
  };

  const borderSegments = useMemo(() => {
    const segs = [];
    const isValHighlighted = (v) => v !== null && !isVoidOrTerm(v) && highlightedShape !== null && Math.floor(v / 2) === Math.floor(highlightedShape / 2);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (isExtVoid(r, c)) continue;
        const val = board[r][c];
        const h1 = isValHighlighted(val);
        const isCurrentVoid = isVoidOrTerm(val);

        let rExt = c === cols - 1 || isExtVoid(r, c + 1);
        let rVal2 = rExt ? null : board[r][c + 1];
        if (rExt || val !== rVal2) {
           let h2 = isValHighlighted(rVal2);
           let isGlow = h1 !== h2;
           let isRightVoid = rExt || isVoidOrTerm(rVal2);
           let isBlack = isCurrentVoid !== isRightVoid || rExt;
           let thickness = isBlack ? 3.5 : 2.5;
           segs.push({ type: 'v', x: c + 1, y: r, color: isGlow ? '#FFC107' : (isBlack ? '#000' : '#888'), isGlow, thickness });
        }

        let bExt = r === rows - 1 || isExtVoid(r + 1, c);
        let bVal2 = bExt ? null : board[r + 1][c];
        if (bExt || val !== bVal2) {
           let h2 = isValHighlighted(bVal2);
           let isGlow = h1 !== h2;
           let isBottomVoid = bExt || isVoidOrTerm(bVal2);
           let isBlack = isCurrentVoid !== isBottomVoid || bExt;
           let thickness = isBlack ? 3.5 : 2.5;
           segs.push({ type: 'h', x: c, y: r + 1, color: isGlow ? '#FFC107' : (isBlack ? '#000' : '#888'), isGlow, thickness });
        }

        if (r === 0 || isExtVoid(r - 1, c)) {
           segs.push({ type: 'h', x: c, y: r, color: h1 !== false ? '#FFC107' : '#000', isGlow: h1 !== false, thickness: 3.5 });
        }
        if (c === 0 || isExtVoid(r, c - 1)) {
           segs.push({ type: 'v', x: c, y: r, color: h1 !== false ? '#FFC107' : '#000', isGlow: h1 !== false, thickness: 3.5 });
        }
      }
    }
    return segs;
  }, [board, exteriorVoids, highlightedShape]);

  const toggleWall = (wallKey) => {
    setRedWalls(prev => {
      const next = new Set(prev);
      if (next.has(wallKey)) next.delete(wallKey); else next.add(wallKey);
      return next;
    });
  };

  const gestureStateRef = useRef({
    startX: 0, startY: 0, startR: 0, startC: 0, startCell: '',
    isDragging: false, isExtending: false, activeSegmentIndex: -1,
    longPressTimer: null, longPressTriggered: false, 
  }).current;

  const updateAllPaths = (newPaths) => {
    pathsRef.current = newPaths;
    setUserPaths(newPaths);
  };

  const handleTouchStart = (evt) => {
    const { locationX, locationY } = evt.nativeEvent;
    const c = Math.max(0, Math.min(cols - 1, Math.floor(locationX / cellSize)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor(locationY / cellSize)));
    gestureStateRef.startX = locationX; gestureStateRef.startY = locationY;
    gestureStateRef.startR = r; gestureStateRef.startC = c;
    gestureStateRef.startCell = `${r},${c}`; gestureStateRef.isDragging = false;
    gestureStateRef.isExtending = false; gestureStateRef.activeSegmentIndex = -1;
    gestureStateRef.longPressTriggered = false;
    gestureStateRef.longPressTimer = setTimeout(() => {
      if (!gestureStateRef.isDragging && !isVoidOrTerm(board[r][c])) {
        setHighlightedShape(board[r][c]); gestureStateRef.longPressTriggered = true; 
      }
    }, 250);
  };

  const handleTouchMove = (evt) => {
    if (gestureStateRef.longPressTriggered) return;
    const { locationX, locationY } = evt.nativeEvent;
    const c = Math.max(0, Math.min(cols - 1, Math.floor(locationX / cellSize)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor(locationY / cellSize)));
    const dx = locationX - gestureStateRef.startX;
    const dy = locationY - gestureStateRef.startY;

    if (!gestureStateRef.isDragging && (dx * dx + dy * dy > 64)) {
      gestureStateRef.isDragging = true;
      clearTimeout(gestureStateRef.longPressTimer);
      setHighlightedShape(null);
      gestureStateRef.longPressTriggered = false; 

      let allPaths = [...pathsRef.current];
      let startKey = gestureStateRef.startCell;
      let foundIdx = -1;
      for (let i = 0; i < allPaths.length; i++) {
        if (allPaths[i].includes(startKey)) { foundIdx = i; break; }
      }
      if (foundIdx !== -1) {
        let seg = allPaths[foundIdx];
        if (seg[seg.length - 1] === startKey) gestureStateRef.activeSegmentIndex = foundIdx;
        else if (seg[0] === startKey) {
          allPaths[foundIdx] = [...seg].reverse();
          gestureStateRef.activeSegmentIndex = foundIdx; updateAllPaths(allPaths);
        } else {
          const idx = seg.indexOf(startKey);
          allPaths[foundIdx] = seg.slice(0, idx + 1);
          gestureStateRef.activeSegmentIndex = foundIdx; updateAllPaths(allPaths);
        }
      } else {
        if (!isExtVoid(gestureStateRef.startR, gestureStateRef.startC) && !isTerminal(gestureStateRef.startR, gestureStateRef.startC)) {
            allPaths.push([startKey]);
            gestureStateRef.activeSegmentIndex = allPaths.length - 1; updateAllPaths(allPaths);
            setUserXs(prev => {
              if (prev.has(startKey)) { const next = new Set(prev); next.delete(startKey); return next; }
              return prev;
            });
        }
      }
      gestureStateRef.isExtending = true;
    }

    if (gestureStateRef.isDragging && gestureStateRef.isExtending && gestureStateRef.activeSegmentIndex !== -1) {
      let allPaths = [...pathsRef.current];
      let activeIndex = gestureStateRef.activeSegmentIndex;
      let activeSeg = [...allPaths[activeIndex]];
      
      let safety = 0;
      while (safety < 20) {
        safety++;
        if (activeSeg.length === 0) break;
        const lastCell = activeSeg[activeSeg.length - 1];
        const [lr, lc] = lastCell.split(',').map(Number);
        if (lr === r && lc === c) break; 
        let nr = lr, nc = lc;
        if (lr !== r && lc !== c) {
            if (Math.abs(r - lr) > Math.abs(c - lc)) nr += Math.sign(r - lr); else nc += Math.sign(c - lc);
        } else if (lr !== r) nr += Math.sign(r - lr); else nc += Math.sign(c - lc);
        const nextCellStr = `${nr},${nc}`;

        if (activeSeg.length >= 2 && activeSeg[activeSeg.length - 2] === nextCellStr) {
            activeSeg.pop(); allPaths[activeIndex] = activeSeg; updateAllPaths([...allPaths]); continue;
        }

        let hitIdx = -1, hitEnd = null;
        for (let i = 0; i < allPaths.length; i++) {
            if (i === activeIndex) continue;
            const seg = allPaths[i];
            if (seg[0] === nextCellStr) { hitIdx = i; hitEnd = 'start'; break; }
            if (seg[seg.length - 1] === nextCellStr) { hitIdx = i; hitEnd = 'end'; break; }
            if (seg.includes(nextCellStr)) { hitIdx = i; hitEnd = 'middle'; break; }
        }

        if (hitIdx !== -1) {
            if (hitEnd === 'middle') break; 
            let otherSeg = allPaths[hitIdx];
            if (hitEnd === 'start') activeSeg = [...activeSeg, ...otherSeg];
            else activeSeg = [...activeSeg, ...[...otherSeg].reverse()];
            allPaths.splice(hitIdx, 1); 
            if (hitIdx < activeIndex) activeIndex--; 
            allPaths[activeIndex] = activeSeg; gestureStateRef.activeSegmentIndex = activeIndex;
            updateAllPaths([...allPaths]); gestureStateRef.isExtending = false; break; 
        }
        if (activeSeg.includes(nextCellStr)) break;

        if (!isExtVoid(nr, nc) && !isTerminal(nr, nc)) {
            if (getTotalEdges(lastCell, activeSeg, activeIndex) < 2 && getTotalEdges(nextCellStr, activeSeg, activeIndex) < 2) {
                activeSeg.push(nextCellStr); allPaths[activeIndex] = activeSeg; updateAllPaths([...allPaths]);
                setUserXs(prev => {
                  if (prev.has(nextCellStr)) { const next = new Set(prev); next.delete(nextCellStr); return next; }
                  return prev;
                });
                continue;
            }
        }
        break; 
      }
    }
  };

  const handleTouchEnd = (evt) => {
    const wasLongPress = gestureStateRef.longPressTriggered;
    clearTimeout(gestureStateRef.longPressTimer); setHighlightedShape(null); gestureStateRef.longPressTriggered = false;
    if (wasLongPress) return;

    if (!gestureStateRef.isDragging) {
      const { locationX, locationY } = evt.nativeEvent;
      const exactC = locationX / cellSize; const exactR = locationY / cellSize;
      const c = Math.max(0, Math.min(cols - 1, Math.floor(exactC)));
      const r = Math.max(0, Math.min(rows - 1, Math.floor(exactR)));
      const cFrac = exactC - c; const rFrac = exactR - r;
      const val = board[r][c]; const key = `${r},${c}`;

      let handledPathTap = false, pathsChanged = false, newPaths = [];
      for (let i = 0; i < userPaths.length; i++) {
          const seg = userPaths[i];
          if (!handledPathTap && seg.includes(key)) {
              handledPathTap = true;
              const idx = seg.indexOf(key);
              const part1 = seg.slice(0, idx); const part2 = seg.slice(idx + 1);
              if (part1.length > 0) newPaths.push(part1);
              if (part2.length > 0) newPaths.push(part2);
              pathsChanged = true;
          } else newPaths.push(seg);
      }
      if (handledPathTap) { if (pathsChanged) updateAllPaths(newPaths); return; }
      if (allPathSegments.some(seg => seg.includes(key))) return; 

      const margin = 0.25; let toggledWall = false;
      if (cFrac > 1 - margin && c < cols - 1 && board[r][c] !== board[r][c + 1]) {
        if (!doesPathCross(r, c, r, c + 1)) { toggleWall(`${r},${c},right`); toggledWall = true; }
      } else if (cFrac < margin && c > 0 && board[r][c] !== board[r][c - 1]) {
        if (!doesPathCross(r, c - 1, r, c)) { toggleWall(`${r},${c - 1},right`); toggledWall = true; }
      } else if (rFrac > 1 - margin && r < rows - 1 && board[r][c] !== board[r + 1][c]) {
        if (!doesPathCross(r, c, r + 1, c)) { toggleWall(`${r},${c},bottom`); toggledWall = true; }
      } else if (rFrac < margin && r > 0 && board[r][c] !== board[r - 1][c]) {
        if (!doesPathCross(r - 1, c, r, c)) { toggleWall(`${r - 1},${c},bottom`); toggledWall = true; }
      }

      if (toggledWall) return;
      if (!isVoidOrTerm(val) && !isTerminal(r, c) && !isExtVoid(r, c)) {
        setUserXs(prev => {
          const next = new Set(prev);
          if (next.has(key)) next.delete(key); else next.add(key);
          return next;
        });
      }
    }
  };

  // ==========================================
  // SEQUENCED 3D ANIMATION MATH
  // ==========================================
  
  const initialScale = 56 / Math.max(boardWidth, boardHeight);
  
  const flightTranslateX = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [tapPos.x - width/2, 0] 
  });
  
  const flightTranslateY = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [tapPos.y - height/2, 0] 
  });

  const flipScale = flipAnim.interpolate({
    inputRange: [0, 0.35, 0.65, 1],
    outputRange: [initialScale, initialScale * 2.5, 1.05, 1] 
  });

  const backRotateY = flipAnim.interpolate({
    inputRange: [0, 0.35, 0.65, 1],
    outputRange: ['0deg', '0deg', '-180deg', '-180deg'],
    extrapolate: 'clamp'
  });

  const frontRotateY = flipAnim.interpolate({
    inputRange: [0, 0.35, 0.65, 1],
    outputRange: ['180deg', '180deg', '0deg', '0deg'],
    extrapolate: 'clamp'
  });

  const bgOpacity = flipAnim.interpolate({
    inputRange: [0, 0.6, 1],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp'
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      
      {/* LAYER 1: THE LIBRARY */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#F0F4F8' }]}>
        <ScrollView style={styles.libraryList} contentContainerStyle={styles.libraryListContent}>
          <Text style={styles.libraryTitle}>Library</Text>
          {folders.map(folder => (
            <FolderSection 
              key={folder.id} 
              folder={folder} 
              width={width}
              isExpanded={expandedFolder === folder.id} 
              onToggle={() => toggleFolder(folder.id)} 
              onLoadLevel={loadLevel} 
            />
          ))}
        </ScrollView>
      </View>

      {/* LAYER 2: THE 3D GAME BOARD */}
      {activeScreen === 'board' && (
        <View style={StyleSheet.absoluteFill}>
          
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFF', opacity: bgOpacity }]} />
          
          <Animated.View style={[styles.header, { opacity: bgOpacity, marginTop: Platform.OS === 'android' ? StatusBar.currentHeight : 20 }]}>
            <TouchableOpacity onPress={goBackToLibrary} style={styles.libraryButton}>
              <Text style={styles.headerButton}>Library</Text>
            </TouchableOpacity>
            <Text style={[styles.title, isSolved && { color: '#34C759' }]}>
              {isSolved ? 'SOLVED!' : 'WAYMAKER'}
            </Text>
            <View style={{ width: 60 }} />
          </Animated.View>
          
          <Animated.View style={{ 
            position: 'absolute',
            left: width / 2 - boardWidth / 2,
            top: height / 2 - boardHeight / 2,
            width: boardWidth, 
            height: boardHeight, 
            transform: [
              { translateX: flightTranslateX }, 
              { translateY: flightTranslateY }, 
              { scale: flipScale }
            ],
          }}>
            
            {/* BACK OF CARD */}
            <Animated.View style={[
              styles.cardSide, 
              { 
                backgroundColor: activeCardColor, 
                borderRadius: 16 / initialScale, 
                transform: [{ perspective: 1500 }, { rotateY: backRotateY }] 
              }
            ]}>
               <Text style={[styles.cardBackNumber, { fontSize: 30 / initialScale }]}>{currentLevel.id}</Text>
            </Animated.View>

            {/* FRONT OF CARD */}
            <Animated.View style={[
              styles.cardSide, 
              { 
                backgroundColor: '#FFF', 
                transform: [{ perspective: 1500 }, { rotateY: frontRotateY }] 
              }
            ]}>
              <View 
                style={[styles.board, { width: boardWidth, height: boardHeight }]}
                onStartShouldSetResponder={() => true}
                onResponderGrant={handleTouchStart}
                onResponderMove={handleTouchMove}
                onResponderRelease={handleTouchEnd}
              >
                {/* COMPLEX CONTENT WRAPPED IN OPACITY FADE */}
                <Animated.View style={{ flex: 1, opacity: boardOpacity }}>
                  
                  {/* RENDER CELLS */}
                  {board.map((row, r) => row.map((val, c) => {
                    const isVoid = isVoidOrTerm(val);
                    const isTerm = isTerminal(r, c);
                    const hasRedX = userXs.has(`${r},${c}`);
                    let cellBg = '#000000'; 
                    if (isVoid) {
                      if (isExtVoid(r, c) || isTerm) cellBg = '#FFFFFF'; 
                    } else {
                      const pairId = Math.floor(val / 2);
                      cellBg = (val % 2) === shadeParity[pairId] ? '#E3E3E0' : '#FFFFFF';
                    }
                    if (!isVoid && highlightedShape !== null && Math.floor(val / 2) === Math.floor(highlightedShape / 2)) {
                      cellBg = '#FFF7D6'; 
                    }

                    const cx = c * cellSize; const cy = r * cellSize;
                    const armLength = Math.max(cellSize * 0.10, 4); const armThickness = 2;
                    const xLineLength = cellSize * 0.45; const xLineThick = Math.max(cellSize * 0.12, 4);

                    return (
                      <View key={`cell-${r}-${c}`} style={[styles.cell, { left: cx, top: cy, width: cellSize + 1, height: cellSize + 1, backgroundColor: cellBg }]} pointerEvents="none">
                        {!isVoid && (
                          <View style={styles.centerDotAnchor}>
                            {(isPathable(r, c, -1, 0) || isPathable(r, c, 1, 0) || isPathable(r, c, 0, -1) || isPathable(r, c, 0, 1)) && (
                              <View style={{ position: 'absolute', width: armThickness, height: armThickness, backgroundColor: '#000' }} />
                            )}
                            {isPathable(r, c, -1, 0) && <View style={{ position: 'absolute', width: armThickness, height: armLength, backgroundColor: '#000', bottom: 0 }} />}
                            {isPathable(r, c, 1, 0) && <View style={{ position: 'absolute', width: armThickness, height: armLength, backgroundColor: '#000', top: 0 }} />}
                            {isPathable(r, c, 0, -1) && <View style={{ position: 'absolute', height: armThickness, width: armLength, backgroundColor: '#000', right: 0 }} />}
                            {isPathable(r, c, 0, 1) && <View style={{ position: 'absolute', height: armThickness, width: armLength, backgroundColor: '#000', left: 0 }} />}
                          </View>
                        )}
                        {isTerm && <View style={styles.terminalDot} />}
                        {hasRedX && (
                          <View style={[styles.funXContainer, { width: cellSize, height: cellSize }]}>
                            <View style={[styles.funXLine, { width: xLineLength, height: xLineThick, transform: [{ rotate: '45deg' }] }]} />
                            <View style={[styles.funXLine, { width: xLineLength, height: xLineThick, transform: [{ rotate: '-45deg' }] }]} />
                          </View>
                        )}
                      </View>
                    );
                  }))}

                  {/* RENDER BORDERS */}
                  {borderSegments.map((seg, idx) => {
                    const offset = seg.thickness / 2;
                    const pxLeft = seg.x * cellSize - offset; const pxTop = seg.y * cellSize - offset;
                    const dynamicZIndex = seg.isGlow ? 150 : (seg.color === '#000' ? 100 : 50);
                    const glowStyle = seg.isGlow ? { shadowColor: '#FFB800', shadowOpacity: 0.8, shadowRadius: 4, shadowOffset: { width: 0, height: 0 }, elevation: 8 } : {};
                    const subtleJoints = { borderRadius: 1.5 };

                    return seg.type === 'v' ? (
                      <View key={`b-${idx}`} style={[styles.absoluteBorder, glowStyle, subtleJoints, { left: pxLeft, top: pxTop, width: seg.thickness, height: cellSize + seg.thickness, backgroundColor: seg.color, zIndex: dynamicZIndex }]} pointerEvents="none" />
                    ) : (
                      <View key={`b-${idx}`} style={[styles.absoluteBorder, glowStyle, subtleJoints, { left: pxLeft, top: pxTop, width: cellSize + seg.thickness, height: seg.thickness, backgroundColor: seg.color, zIndex: dynamicZIndex }]} pointerEvents="none" />
                    );
                  })}

                  {/* RENDER RED WALLS */}
                  {Array.from(redWalls).map((wallKey) => {
                    const [rStr, cStr, dir] = wallKey.split(',');
                    const r = parseInt(rStr), c = parseInt(cStr);
                    const thickness = 5; const offset = 2.5; 

                    if (dir === 'right') {
                      return (
                        <View key={wallKey} style={[styles.absoluteBorder, { backgroundColor: '#FF3B30', zIndex: 200, borderRadius: 1.5, left: (c + 1) * cellSize - offset, top: r * cellSize - offset, width: thickness, height: cellSize + thickness }]} pointerEvents="none" />
                      );
                    }
                    return (
                      <View key={wallKey} style={[styles.absoluteBorder, { backgroundColor: '#FF3B30', zIndex: 200, borderRadius: 1.5, left: c * cellSize - offset, top: (r + 1) * cellSize - offset, width: cellSize + thickness, height: thickness }]} pointerEvents="none" />
                    );
                  })}

                  {/* RENDER PATHS */}
                  {board.map((row, r) => row.map((val, c) => {
                    if (!isCellInAnyPath(r, c)) return null;
                    const paths = getPathConnections(r, c);
                    const halfOffset = cellSize / 2;

                    return (
                      <View key={`path-${r}-${c}`} style={[styles.cell, { left: c * cellSize, top: r * cellSize, width: cellSize, height: cellSize, zIndex: 250 }]} pointerEvents="none">
                        {paths.top && <View style={[styles.bluePathVert, { top: -1, height: halfOffset + 2, backgroundColor: pathColor }]} />}
                        {paths.bottom && <View style={[styles.bluePathVert, { bottom: -1, height: halfOffset + 2, backgroundColor: pathColor }]} />}
                        {paths.left && <View style={[styles.bluePathHoriz, { left: -1, width: halfOffset + 2, backgroundColor: pathColor }]} />}
                        {paths.right && <View style={[styles.bluePathHoriz, { right: -1, width: halfOffset + 2, backgroundColor: pathColor }]} />}
                        <View style={[styles.bluePathCenterDot, { backgroundColor: pathColor }]} />
                      </View>
                    );
                  }))}
                  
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
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingHorizontal: 20, marginBottom: 20, height: 50 },
  libraryButton: { width: 60, height: 40, justifyContent: 'center' },
  headerButton: { fontSize: 16, color: '#007AFF', fontWeight: 'bold' },
  title: { fontSize: 24, fontWeight: 'bold', letterSpacing: 2, color: '#000', flex: 1, textAlign: 'center' },
  libraryList: { flex: 1, width: '100%' },
  libraryListContent: { paddingHorizontal: 20, paddingTop: 40, paddingBottom: 100 },
  libraryTitle: { fontSize: 36, fontWeight: 'bold', marginBottom: 30, color: '#333', fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual', textAlign: 'center' },
  folderSection: { marginBottom: 20 }, 
  folderHeader: { paddingVertical: 10, paddingHorizontal: 15, borderRadius: 16, height: 60, alignItems: 'center', justifyContent: 'center' },
  folderTitle: { fontSize: 24, fontWeight: 'bold', fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual', textAlign: 'center' },
  levelBox: { width: 56, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5 },
  levelNumber: { fontSize: 24, color: '#FFF', fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual' },
  pathLine: { position: 'absolute', width: 12, zIndex: 1, borderRadius: 6 },
  cardSide: { position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.15, shadowRadius: 15, elevation: 10 },
  cardBackNumber: { fontWeight: 'bold', color: 'rgba(255,255,255,0.8)', fontFamily: Platform.OS === 'ios' ? 'Marker Felt' : 'casual' },
  board: { position: 'relative', overflow: 'hidden', borderRadius: 8 }, 
  cell: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  centerDotAnchor: { position: 'absolute', width: 0, height: 0, justifyContent: 'center', alignItems: 'center' },
  bluePathVert: { position: 'absolute', width: 8, left: '50%', marginLeft: -4 },
  bluePathHoriz: { position: 'absolute', height: 8, top: '50%', marginTop: -4 },
  bluePathCenterDot: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  terminalDot: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#000', zIndex: 20 },
  funXContainer: { position: 'absolute', justifyContent: 'center', alignItems: 'center', zIndex: 30 },
  funXLine: { position: 'absolute', backgroundColor: '#FF3B30', borderRadius: 6 }, 
  absoluteBorder: { position: 'absolute' },
});