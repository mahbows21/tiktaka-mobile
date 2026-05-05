import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Button, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameBoard } from '../components/GameBoard';
import { useGameEngine } from '../hooks/useGameEngine';

export default function PuzzleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  const board = params.board ? JSON.parse(params.board) : [];
  const currentLevel = params.currentLevel ? JSON.parse(params.currentLevel) : {};
  const puzzleName = params.puzzleName || "Mini #3";
  
  const rows = board?.length || 0;
  const cols = rows > 0 ? board[0].length : 0;
  const cellSize = 40; 

  const game = useGameEngine(currentLevel, board, cellSize, rows, cols);
  const [modalVisible, setModalVisible] = useState(null); 

  const handleCloseModal = () => setModalVisible(null);

  const BottomButton = ({ title, onPress }) => (
    <TouchableOpacity style={styles.footerBtn} onPress={onPress}>
      <Text style={styles.footerBtnText}>{title}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.container}>
        
        {/* --- HEADER --- */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.libraryBtn} onPress={() => router.back()}>
            <Text style={styles.libraryBtnText}>{'< Library'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{puzzleName}</Text>
          <View style={{ width: 80 }} /> 
        </View>

        {/* --- GAME BOARD --- */}
        <View style={styles.boardContainer}>
          {rows > 0 ? (
            <View 
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={game.handleTouchStart}
              onResponderMove={game.handleTouchMove}
              onResponderRelease={game.handleTouchEnd}
            >
              <GameBoard board={board} cellSize={cellSize} {...game} />
            </View>
          ) : (
            <Text>Loading Board...</Text>
          )}
        </View>

        {/* --- FOOTER / BOTTOM BAR --- */}
        <View style={styles.footer}>
          <BottomButton title="Undo" onPress={game.undo} />
          <BottomButton title="Feedback" onPress={() => setModalVisible('feedback')} />
          <BottomButton title="Settings" onPress={() => setModalVisible('settings')} />
          <BottomButton title="Rules" onPress={() => setModalVisible('rules')} />
        </View>

      </View>

      {/* --- MODALS --- */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible !== null}
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {modalVisible === 'feedback' && (
              <>
                <Text style={styles.modalTitle}>Report an Issue</Text>
                <Text style={styles.modalText}>Found a bug in {puzzleName}? Let us know below.</Text>
              </>
            )}
            {modalVisible === 'settings' && (
              <>
                <Text style={styles.modalTitle}>Settings</Text>
                <Text style={styles.modalText}>Toggle Dark Mode, Haptics, etc.</Text>
              </>
            )}
            {modalVisible === 'rules' && (
              <>
                <Text style={styles.modalTitle}>How to Play</Text>
                <Text style={styles.modalText}>1. Connect the two terminals with a single line.</Text>
                <Text style={styles.modalText}>2. The line must satisfy all shape logic conditions.</Text>
              </>
            )}
            <View style={{ marginTop: 20 }}>
              <Button title="Close" onPress={handleCloseModal} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'pink', 
  },
  container: {
    flex: 1,
    justifyContent: 'space-between', 
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'yellow', 
    zIndex: 10,
  },
  libraryBtn: {
    backgroundColor: '#EF4444', 
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    width: 80,
    alignItems: 'center',
  },
  libraryBtnText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  boardContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'cyan', 
    overflow: 'hidden', 
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 20,
    paddingBottom: 30, 
    backgroundColor: 'lime', 
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  footerBtn: {
    padding: 10,
  },
  footerBtnText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: '80%',
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  modalText: {
    fontSize: 16,
    color: '#444',
    marginBottom: 8,
  }
});