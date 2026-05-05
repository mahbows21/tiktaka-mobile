import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

export default function HomeScreen() {
  const router = useRouter(); // <-- Add this

  return (
    <View style={styles.container}>
      {/* Your existing home screen code is here */}
      
      {/* Drop this button somewhere visible */}
      <Button 
        title="Go to Puzzle Screen" 
        onPress={() => router.push('/puzzle')} 
      />
    </View>
  );
}

export const GameBoard = ({
  board, cellSize, shadeParity, highlightedShape, userXs, 
  borderSegments, userPaths, allPathSegments, redWalls, pathColor,
  isVoidOrTerm, isExtVoid, isTerminal
}) => {
  const rows = board.length;
  const cols = rows > 0 ? board[0].length : 0;
  const width = cols * cellSize;
  const height = rows * cellSize;

  const getCenter = (r, c) => [c * cellSize + cellSize / 2, r * cellSize + cellSize / 2];

  // Helper to determine if a cell is an active, playable puzzle shape
  const isPuzzle = (r, c) => {
    if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
    if (isExtVoid(r, c)) return false;
    if (isVoidOrTerm(board[r][c])) return false;
    return true;
  };

  return (
    <View style={{ width, height, backgroundColor: '#FFFFFF' }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        
        {/* --- 1. SHAPE SHADING & VOIDS --- */}
        {board.map((row, r) => row.map((val, c) => {
          const isTerm = isTerminal(r, c);
          
          if (isExtVoid(r, c) && !isTerm) return null;

          const isVoid = isVoidOrTerm(val);
          let bgColor = '#FFFFFF'; 

          if (!isVoid) {
            const pairId = Math.floor(val / 2);
            const isShaded = (val % 2 === 1) !== (shadeParity[pairId] === 1);
            if (isShaded) bgColor = '#E0E0E0'; 
          } else {
            bgColor = isTerm ? '#FFFFFF' : '#000000'; 
          }

          return (
            <Rect 
              key={`bg-${r}-${c}`} 
              x={c * cellSize} 
              y={r * cellSize} 
              width={cellSize} 
              height={cellSize} 
              fill={bgColor} 
            />
          );
        }))}

        {/* --- 1.5. GLOW HIGHLIGHT (Underneath paths and borders) --- */}
        {board.map((row, r) => row.map((val, c) => {
          if (isExtVoid(r, c) || isVoidOrTerm(val)) return null;

          const isHighlight = highlightedShape !== null && Math.floor(val / 2) === Math.floor(highlightedShape / 2);
          if (!isHighlight) return null;

          return (
            <Rect 
              key={`highlight-${r}-${c}`} 
              x={c * cellSize} 
              y={r * cellSize} 
              width={cellSize} 
              height={cellSize} 
              fill="rgba(255, 215, 0, 0.25)" // Soft inner light
              stroke="rgba(255, 215, 0, 0.8)" // Bright border glow
              strokeWidth={cellSize * 0.1}
            />
          );
        }))}

        {/* --- 2. SMART PLUSSES (Black & Registration Marks) --- */}
        {board.map((row, r) => row.map((val, c) => {
          if (isExtVoid(r, c) || isVoidOrTerm(val)) return null;
          
          const cx = c * cellSize + cellSize / 2;
          const cy = r * cellSize + cellSize / 2;
          const size = cellSize * 0.08; 

          return (
            <G key={`plus-${r}-${c}`}>
              {isPuzzle(r - 1, c) && <Line x1={cx} y1={cy} x2={cx} y2={cy - size} stroke="#000000" strokeWidth={2} strokeLinecap="round" />}
              {isPuzzle(r + 1, c) && <Line x1={cx} y1={cy} x2={cx} y2={cy + size} stroke="#000000" strokeWidth={2} strokeLinecap="round" />}
              {isPuzzle(r, c - 1) && <Line x1={cx} y1={cy} x2={cx - size} y2={cy} stroke="#000000" strokeWidth={2} strokeLinecap="round" />}
              {isPuzzle(r, c + 1) && <Line x1={cx} y1={cy} x2={cx + size} y2={cy} stroke="#000000" strokeWidth={2} strokeLinecap="round" />}
            </G>
          );
        }))}

        {/* --- 3. SMART SHAPE BORDERS --- */}
        {borderSegments.map((seg, i) => {
          let x1, y1, x2, y2, cell1, cell2;
          
          if (seg.type === 'h') {
            x1 = seg.x * cellSize; y1 = seg.y * cellSize;
            x2 = (seg.x + 1) * cellSize; y2 = seg.y * cellSize;
            cell1 = isPuzzle(seg.y - 1, seg.x);
            cell2 = isPuzzle(seg.y, seg.x);
          } else {
            x1 = seg.x * cellSize; y1 = seg.y * cellSize;
            x2 = seg.x * cellSize; y2 = (seg.y + 1) * cellSize;
            cell1 = isPuzzle(seg.y, seg.x - 1);
            cell2 = isPuzzle(seg.y, seg.x);
          }
          
          const isPerimeter = cell1 !== cell2;
          const strokeColor = isPerimeter ? "#000000" : "#666666";
          const strokeW = isPerimeter ? 3.5 : 2; 

          return (
            <Line 
              key={`border-${i}`} 
              x1={x1} y1={y1} x2={x2} y2={y2} 
              stroke={strokeColor} 
              strokeWidth={strokeW} 
              strokeLinecap="round" 
            />
          );
        })}

        {/* --- 4. PRE-SET TRAVEL ROUTES (Solid Blue) --- */}
        {allPathSegments.map((seg, i) => {
          const points = seg.map(p => { const [r,c] = p.split(',').map(Number); return getCenter(r,c); });
          const d = points.map((p, index) => `${index === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
          return (
            <Path 
              key={`all-path-${i}`} 
              d={d} 
              stroke="#3B82F6" 
              strokeWidth={cellSize * 0.20} 
              fill="none" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
            />
          );
        })}

        {/* --- 5. DRAWN USER PATHS (Dynamic Color) --- */}
        {userPaths.map((seg, i) => {
          const points = seg.map(p => { const [r,c] = p.split(',').map(Number); return getCenter(r,c); });
          const d = points.map((p, index) => `${index === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
          return (
            <Path 
              key={`user-path-${i}`} 
              d={d} 
              stroke={pathColor || "#3B82F6"} // Will turn orange if parent passes an orange hex!
              strokeWidth={cellSize * 0.20} 
              fill="none" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
            />
          );
        })}

        {/* --- 6. RED WALLS (Thinner, Full Unit) --- */}
        {Array.from(redWalls).map((wall) => {
          const [rStr, cStr, dir] = wall.split(',');
          const r = Number(rStr), c = Number(cStr);
          let x1, y1, x2, y2;
          
          if (dir === 'right') {
            x1 = (c + 1) * cellSize; y1 = r * cellSize;
            x2 = (c + 1) * cellSize; y2 = (r + 1) * cellSize;
          } else {
            x1 = c * cellSize; y1 = (r + 1) * cellSize;
            x2 = (c + 1) * cellSize; y2 = (r + 1) * cellSize;
          }
          
          return (
            <Line 
              key={`wall-${wall}`} 
              x1={x1} y1={y1} x2={x2} y2={y2} 
              stroke="#EF4444" 
              strokeWidth={cellSize * 0.08} 
              strokeLinecap="butt" 
            />
          );
        })}

        {/* --- 7. USER X's (Smaller, Bolder, Bright Red) --- */}
        {Array.from(userXs).map(coord => {
          const [rStr, cStr] = coord.split(',');
          const r = Number(rStr), c = Number(cStr);
          const cx = c * cellSize + cellSize / 2;
          const cy = r * cellSize + cellSize / 2;
          const size = cellSize * 0.2; 
          
          return (
            <G key={`x-${coord}`}>
              <Line x1={cx - size} y1={cy - size} x2={cx + size} y2={cy + size} stroke="#EF4444" strokeWidth={cellSize * 0.12} strokeLinecap="round" />
              <Line x1={cx + size} y1={cy - size} x2={cx - size} y2={cy + size} stroke="#EF4444" strokeWidth={cellSize * 0.12} strokeLinecap="round" />
            </G>
          );
        })}

        {/* --- 8. TERMINALS (Highlights removed from here) --- */}
        {board.map((row, r) => row.map((val, c) => {
          const isTerm = isTerminal(r, c);
          if (!isTerm) return null;

          const cx = c * cellSize + cellSize / 2;
          const cy = r * cellSize + cellSize / 2;

          return (
            <Circle key={`term-${r}-${c}`} cx={cx} cy={cy} r={cellSize * 0.12} fill="#000000" />
          );
        }))}

      </Svg>
    </View>
  );
};