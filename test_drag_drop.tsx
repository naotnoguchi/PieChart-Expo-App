// ドラッグ&ドロップ機能のテスト用コンポーネント
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { CreateTemplateModal } from './components/CreateTemplateModal';
import { Block } from './types';

export default function TestDragDrop() {
  const [showModal, setShowModal] = useState(false);

  const handleSave = (templateName: string, blocks: Block[]) => {
    console.log('テンプレート保存:', {
      name: templateName,
      blocksCount: blocks.length,
      blocks: blocks.map(block => ({
        name: block.name,
        time: `${block.startTime}-${block.endTime}`,
        color: block.color
      }))
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>ドラッグ&ドロップ機能テスト</Text>
      <Text style={styles.description}>
        新しく実装したドラッグ&ドロップ式テンプレート作成UIをテストします。
      </Text>
      
      <TouchableOpacity 
        style={styles.testButton}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.testButtonText}>テンプレート作成画面を開く</Text>
      </TouchableOpacity>
      
      <View style={styles.instructions}>
        <Text style={styles.instructionTitle}>テスト手順:</Text>
        <Text style={styles.instructionText}>1. 「ドラッグ&ドロップ」モードを選択</Text>
        <Text style={styles.instructionText}>2. 左のプリセットブロックを円グラフにドラッグ</Text>
        <Text style={styles.instructionText}>3. 複数のブロックを追加してテンプレート作成</Text>
        <Text style={styles.instructionText}>4. 「リスト形式」モードに切り替えて比較</Text>
        <Text style={styles.instructionText}>5. テンプレートを保存してコンソールログを確認</Text>
      </View>

      <CreateTemplateModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onSave={handleSave}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
    color: '#333',
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 32,
    color: '#666',
    lineHeight: 24,
  },
  testButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 32,
  },
  testButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  instructions: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e5ea',
  },
  instructionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#333',
  },
  instructionText: {
    fontSize: 14,
    marginBottom: 8,
    color: '#666',
    lineHeight: 20,
  },
});