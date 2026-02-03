import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { PanGestureHandler } from 'react-native-gesture-handler';
import Animated, { 
  useAnimatedGestureHandler, 
  useAnimatedStyle, 
  useSharedValue,
  withSpring,
  runOnJS
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { BlockType } from '../types';

interface PresetBlockPanelProps {
  blockTypes: BlockType[];
  onDragStart: (blockType: BlockType | null) => void;
}

export function PresetBlockPanel({ blockTypes, onDragStart }: PresetBlockPanelProps) {
  return (
    <ScrollView style={styles.presetPanel}>
      <Text style={styles.panelTitle}>ブロックタイプ</Text>
      {blockTypes.map(blockType => (
        <DraggablePresetBlock
          key={blockType.id}
          blockType={blockType}
          onDragStart={onDragStart}
        />
      ))}
    </ScrollView>
  );
}

interface DraggablePresetBlockProps {
  blockType: BlockType;
  onDragStart: (blockType: BlockType | null) => void;
}

function DraggablePresetBlock({ blockType, onDragStart }: DraggablePresetBlockProps) {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const gestureHandler = useAnimatedGestureHandler({
    onStart: () => {
      runOnJS(onDragStart)(blockType);
      scale.value = withSpring(1.1);
      opacity.value = withSpring(0.8);
    },
    onActive: (event) => {
      translateX.value = event.translationX;
      translateY.value = event.translationY;
    },
    onEnd: () => {
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      scale.value = withSpring(1);
      opacity.value = withSpring(1);
      runOnJS(onDragStart)(null);
    },
    onCancel: () => {
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      scale.value = withSpring(1);
      opacity.value = withSpring(1);
      runOnJS(onDragStart)(null);
    },
  });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <PanGestureHandler onGestureEvent={gestureHandler}>
      <Animated.View style={[styles.presetBlock, animatedStyle]}>
        <View 
          style={[
            styles.blockColorDot, 
            { backgroundColor: blockType.color }
          ]} 
        />
        <Ionicons 
          name={blockType.icon as any} 
          size={20} 
          color={blockType.color} 
        />
        <Text style={styles.blockName}>{blockType.name}</Text>
        <View style={styles.dragHandle}>
          <Ionicons name="reorder-two-outline" size={16} color="#999" />
        </View>
      </Animated.View>
    </PanGestureHandler>
  );
}

const styles = StyleSheet.create({
  presetPanel: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginRight: 20,
    maxHeight: '100%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#333',
  },
  presetBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  blockColorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  blockName: {
    fontSize: 16,
    color: '#333',
    marginLeft: 8,
    flex: 1,
  },
  dragHandle: {
    marginLeft: 8,
    padding: 4,
  },
});