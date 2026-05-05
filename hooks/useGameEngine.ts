import { useMemo, useRef, useState } from 'react';
import { Colors } from '../constants/theme'; // Adjust path if needed

export const useGameEngine = (currentLevel, board, cellSize, rows, cols) => {
  const hints = currentLevel?.hints || {};
  const [highlightedShape, setHighlightedShape] = useState(null);
  const [userXs, setUserXs] = useState(new Set());
  const [redWalls, setRedWalls] = useState(new Set());
  const [userPaths, setUserPaths] = useState([]);
  
  // Undo History State
  const [history, setHistory] = useState([]);
  const pathsRef = useRef([]);

  const termStartPath = hints.terminal_start || [];
  const termEndPath = hints.terminal_end || [];
  const logicHookPath = hints.logic_hook || [];
  const termStart = termStartPath.length > 0 ? termStartPath[0] : null;
  const termEnd = termEndPath.length > 0 ? termEndPath[termEndPath.length - 1] : null;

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
      if (Array.isArray(sol[0])) sol.forEach(processSegment); else processSegment(sol);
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
    for (let edge of currentEdges) { if (!solutionEdges.has(edge)) return false; }
    return true;
  }, [solutionEdges, currentEdges]);

  // NEW: Check if terminals are connected via current edges
  const isConnected = useMemo(() => {
    if (!termStart || !termEnd) return false;
    const startNode = `${termStart[0]},${termStart[1]}`;
    const endNode = `${termEnd[0]},${termEnd[1]}`;

    const adj = {};
    for (const edge of currentEdges) {
      const [u, v] = edge.split('|');
      if (!adj[u]) adj[u] = [];
      if (!adj[v]) adj[v] = [];
      adj[u].push(v);
      adj[v].push(u);
    }

    if (!adj[startNode]) return false;
    const q = [startNode];
    const visited = new Set([startNode]);
    while (q.length > 0) {
      const curr = q.shift();
      if (curr === endNode) return true;
      for (const neighbor of (adj[curr] || [])) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          q.push(neighbor);
        }
      }
    }
    return false;
  }, [currentEdges, termStart, termEnd]);

  // Updated Path Color Logic
  const pathColor = isSolved ? Colors.success : (isConnected ? '#F97316' : Colors.primary);

  const isTerminal = (r, c) => {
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
        if ((r === 0 || r === rows - 1 || c === 0 || c === cols - 1) && isVoidOrTerm(board[r][c])) {
          ext.add(`${r},${c}`); queue.push([r, c]);
        }
      }
    }
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && isVoidOrTerm(board[nr][nc]) && !ext.has(`${nr},${nc}`)) {
          ext.add(`${nr},${nc}`); queue.push([nr, nc]);
        }
      }
    }
    return ext;
  }, [board, rows, cols]);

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
  }, [board, rows, cols]);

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
    userPaths.forEach((seg, idx) => { if (idx !== activeIdx) countEdges(seg); });
    if (testActiveSeg) countEdges(testActiveSeg);
    return count;
  };

  const doesPathCross = (r1, c1, r2, c2) => {
    const s1 = `${r1},${c1}`, s2 = `${r2},${c2}`;
    const segs = [...allPathSegments, ...userPaths];
    for (const seg of segs) {
      for (let i = 0; i < seg.length - 1; i++) {
        if ((seg[i] === s1 && seg[i+1] === s2) || (seg[i] === s2 && seg[i+1] === s1)) return true;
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
          let isBlack = isCurrentVoid !== (rExt || isVoidOrTerm(rVal2)) || rExt;
          segs.push({ type: 'v', x: c + 1, y: r, color: isGlow ? Colors.borderGlow : (isBlack ? Colors.black : Colors.borderGray), isGlow, thickness: isBlack ? 3.5 : 2.5 });
        }

        let bExt = r === rows - 1 || isExtVoid(r + 1, c);
        let bVal2 = bExt ? null : board[r + 1][c];
        if (bExt || val !== bVal2) {
          let h2 = isValHighlighted(bVal2);
          let isGlow = h1 !== h2;
          let isBlack = isCurrentVoid !== (bExt || isVoidOrTerm(bVal2)) || bExt;
          segs.push({ type: 'h', x: c, y: r + 1, color: isGlow ? Colors.borderGlow : (isBlack ? Colors.black : Colors.borderGray), isGlow, thickness: isBlack ? 3.5 : 2.5 });
        }

        if (r === 0 || isExtVoid(r - 1, c)) segs.push({ type: 'h', x: c, y: r, color: h1 !== false ? Colors.borderGlow : Colors.black, isGlow: h1 !== false, thickness: 3.5 });
        if (c === 0 || isExtVoid(r, c - 1)) segs.push({ type: 'v', x: c, y: r, color: h1 !== false ? Colors.borderGlow : Colors.black, isGlow: h1 !== false, thickness: 3.5 });
      }
    }
    return segs;
  }, [board, exteriorVoids, highlightedShape, rows, cols]);

  // NEW: Save History Function
  const saveStateToHistory = () => {
    setHistory(prev => [...prev, {
      paths: [...pathsRef.current],
      walls: new Set(redWalls),
      xs: new Set(userXs)
    }]);
  };

  // NEW: Undo Function
  const undo = () => {
    setHistory(prev => {
      if (prev.length === 0) return prev;
      const newHistory = [...prev];
      const lastState = newHistory.pop();
      setUserPaths(lastState.paths);
      pathsRef.current = lastState.paths;
      setRedWalls(lastState.walls);
      setUserXs(lastState.xs);
      return newHistory;
    });
  };

  const toggleWall = (wallKey) => {
    saveStateToHistory();
    setRedWalls(prev => new Set(prev).has(wallKey) ? (new Set([...prev].filter(x => x !== wallKey))) : new Set([...prev, wallKey]));
  };

  const gestureStateRef = useRef({
    startX: 0, startY: 0, startR: 0, startC: 0, startCell: '',
    isDragging: false, isExtending: false, activeSegmentIndex: -1,
    longPressTimer: null, longPressTriggered: false,
  }).current;

  const updateAllPaths = (newPaths) => { pathsRef.current = newPaths; setUserPaths(newPaths); };

  const handleTouchStart = (evt) => {
    const { locationX, locationY } = evt.nativeEvent;
    const c = Math.max(0, Math.min(cols - 1, Math.floor(locationX / cellSize)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor(locationY / cellSize)));
    gestureStateRef.startX = locationX; gestureStateRef.startY = locationY;
    gestureStateRef.startR = r; gestureStateRef.startC = c; gestureStateRef.startCell = `${r},${c}`;
    gestureStateRef.isDragging = false; gestureStateRef.isExtending = false; gestureStateRef.activeSegmentIndex = -1; gestureStateRef.longPressTriggered = false;
    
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
    const dx = locationX - gestureStateRef.startX, dy = locationY - gestureStateRef.startY;

    if (!gestureStateRef.isDragging && (dx * dx + dy * dy > 64)) {
      saveStateToHistory(); // Save state right as a drag begins
      gestureStateRef.isDragging = true; clearTimeout(gestureStateRef.longPressTimer); setHighlightedShape(null); gestureStateRef.longPressTriggered = false;
      let allPaths = [...pathsRef.current]; let startKey = gestureStateRef.startCell; let foundIdx = allPaths.findIndex(p => p.includes(startKey));
      if (foundIdx !== -1) {
        let seg = allPaths[foundIdx];
        if (seg[seg.length - 1] === startKey) gestureStateRef.activeSegmentIndex = foundIdx;
        else if (seg[0] === startKey) { allPaths[foundIdx] = [...seg].reverse(); gestureStateRef.activeSegmentIndex = foundIdx; updateAllPaths(allPaths); }
        else { allPaths[foundIdx] = seg.slice(0, seg.indexOf(startKey) + 1); gestureStateRef.activeSegmentIndex = foundIdx; updateAllPaths(allPaths); }
      } else {
        if (!isExtVoid(gestureStateRef.startR, gestureStateRef.startC) && !isTerminal(gestureStateRef.startR, gestureStateRef.startC)) {
          allPaths.push([startKey]); gestureStateRef.activeSegmentIndex = allPaths.length - 1; updateAllPaths(allPaths);
          setUserXs(prev => prev.has(startKey) ? new Set([...prev].filter(x => x !== startKey)) : prev);
        }
      }
      gestureStateRef.isExtending = true;
    }

    if (gestureStateRef.isDragging && gestureStateRef.isExtending && gestureStateRef.activeSegmentIndex !== -1) {
      let allPaths = [...pathsRef.current]; let activeIndex = gestureStateRef.activeSegmentIndex; let activeSeg = [...allPaths[activeIndex]];
      let safety = 0;
      while (safety < 20) {
        safety++; if (activeSeg.length === 0) break;
        const [lr, lc] = activeSeg[activeSeg.length - 1].split(',').map(Number);
        if (lr === r && lc === c) break;
        let nr = lr, nc = lc;
        if (lr !== r && lc !== c) { if (Math.abs(r - lr) > Math.abs(c - lc)) nr += Math.sign(r - lr); else nc += Math.sign(c - lc); }
        else if (lr !== r) nr += Math.sign(r - lr); else nc += Math.sign(c - lc);
        const nextCellStr = `${nr},${nc}`;

        if (activeSeg.length >= 2 && activeSeg[activeSeg.length - 2] === nextCellStr) {
          activeSeg.pop(); allPaths[activeIndex] = activeSeg; updateAllPaths([...allPaths]); continue;
        }

        let hitIdx = -1, hitEnd = null;
        for (let i = 0; i < allPaths.length; i++) {
          if (i === activeIndex) continue;
          if (allPaths[i][0] === nextCellStr) { hitIdx = i; hitEnd = 'start'; break; }
          if (allPaths[i][allPaths[i].length - 1] === nextCellStr) { hitIdx = i; hitEnd = 'end'; break; }
          if (allPaths[i].includes(nextCellStr)) { hitIdx = i; hitEnd = 'middle'; break; }
        }

        if (hitIdx !== -1) {
          if (hitEnd === 'middle') break;
          activeSeg = [...activeSeg, ...(hitEnd === 'start' ? allPaths[hitIdx] : [...allPaths[hitIdx]].reverse())];
          allPaths.splice(hitIdx, 1); if (hitIdx < activeIndex) activeIndex--;
          allPaths[activeIndex] = activeSeg; gestureStateRef.activeSegmentIndex = activeIndex; updateAllPaths([...allPaths]); gestureStateRef.isExtending = false; break;
        }
        if (activeSeg.includes(nextCellStr)) break;

        if (!isExtVoid(nr, nc) && !isTerminal(nr, nc)) {
          if (getTotalEdges(activeSeg[activeSeg.length - 1], activeSeg, activeIndex) < 2 && getTotalEdges(nextCellStr, activeSeg, activeIndex) < 2) {
            activeSeg.push(nextCellStr); allPaths[activeIndex] = activeSeg; updateAllPaths([...allPaths]);
            setUserXs(prev => prev.has(nextCellStr) ? new Set([...prev].filter(x => x !== nextCellStr)) : prev);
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
      const exactC = locationX / cellSize, exactR = locationY / cellSize;
      const c = Math.max(0, Math.min(cols - 1, Math.floor(exactC))), r = Math.max(0, Math.min(rows - 1, Math.floor(exactR)));
      const cFrac = exactC - c, rFrac = exactR - r;
      const val = board[r][c], key = `${r},${c}`;

      let handledPathTap = false, pathsChanged = false, newPaths = [];
      for (let i = 0; i < userPaths.length; i++) {
        if (!handledPathTap && userPaths[i].includes(key)) {
          handledPathTap = true; const idx = userPaths[i].indexOf(key);
          const part1 = userPaths[i].slice(0, idx), part2 = userPaths[i].slice(idx + 1);
          if (part1.length > 0) newPaths.push(part1); if (part2.length > 0) newPaths.push(part2);
          pathsChanged = true;
        } else newPaths.push(userPaths[i]);
      }
      if (handledPathTap) { 
        if (pathsChanged) { saveStateToHistory(); updateAllPaths(newPaths); } 
        return; 
      }
      if (allPathSegments.some(seg => seg.includes(key))) return;

      const margin = 0.25; let toggledWall = false;
      if (cFrac > 1 - margin && c < cols - 1 && board[r][c] !== board[r][c + 1]) { if (!doesPathCross(r, c, r, c + 1)) { toggleWall(`${r},${c},right`); toggledWall = true; } }
      else if (cFrac < margin && c > 0 && board[r][c] !== board[r][c - 1]) { if (!doesPathCross(r, c - 1, r, c)) { toggleWall(`${r},${c - 1},right`); toggledWall = true; } }
      else if (rFrac > 1 - margin && r < rows - 1 && board[r][c] !== board[r + 1][c]) { if (!doesPathCross(r, c, r + 1, c)) { toggleWall(`${r},${c},bottom`); toggledWall = true; } }
      else if (rFrac < margin && r > 0 && board[r][c] !== board[r - 1][c]) { if (!doesPathCross(r - 1, c, r, c)) { toggleWall(`${r - 1},${c},bottom`); toggledWall = true; } }

      if (toggledWall) return;
      if (!isVoidOrTerm(val) && !isTerminal(r, c) && !isExtVoid(r, c)) {
        saveStateToHistory();
        setUserXs(prev => new Set(prev).has(key) ? new Set([...prev].filter(x => x !== key)) : new Set([...prev, key]));
      }
    }
  };

  const resetGame = () => {
    saveStateToHistory();
    setUserPaths([]);
    pathsRef.current = [];
    setUserXs(new Set());
    setRedWalls(new Set());
    setHighlightedShape(null);
  };

  return {
    highlightedShape, userXs, redWalls, userPaths, allPathSegments,
    isSolved, pathColor, borderSegments, shadeParity,
    isVoidOrTerm, isExtVoid, isTerminal, 
    handleTouchStart, handleTouchMove, handleTouchEnd, resetGame, undo, history
  };
};