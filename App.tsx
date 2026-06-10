import 'expo-router/entry';

// Polyfill Buffer for libraries that expect Node's Buffer in React Native environments.
import { Buffer } from 'buffer';
(global as any).Buffer = (global as any).Buffer || Buffer;
