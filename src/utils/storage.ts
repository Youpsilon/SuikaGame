import NativeAsyncStorage from '@react-native-async-storage/async-storage';

// In-memory fallback si le module natif n'est pas compilé
const memoryStorage: Record<string, string> = {};

const isNativeModuleError = (e: any) => {
    return e && e.message && typeof e.message === 'string' && e.message.includes('Native module is null');
};

const AsyncStorage = {
    getItem: async (key: string): Promise<string | null> => {
        try {
            return await NativeAsyncStorage.getItem(key);
        } catch (e: any) {
            if (isNativeModuleError(e)) {
                return memoryStorage[key] || null;
            }
            throw e;
        }
    },
    setItem: async (key: string, value: string): Promise<void> => {
        try {
            await NativeAsyncStorage.setItem(key, value);
        } catch (e: any) {
            if (isNativeModuleError(e)) {
                memoryStorage[key] = value;
                return;
            }
            throw e;
        }
    },
    removeItem: async (key: string): Promise<void> => {
        try {
            await NativeAsyncStorage.removeItem(key);
        } catch (e: any) {
            if (isNativeModuleError(e)) {
                delete memoryStorage[key];
                return;
            }
            throw e;
        }
    }
};

export default AsyncStorage;
