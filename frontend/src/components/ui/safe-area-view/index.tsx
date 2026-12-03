'use client';
import { styled } from 'nativewind';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';

export const SafeAreaView = styled(
  RNSafeAreaView as never,
  { className: 'style' } as never,
) as typeof RNSafeAreaView;
