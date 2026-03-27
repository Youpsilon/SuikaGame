import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Alert,
} from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen() {
    const { signIn, signUp } = useAuth();
    const [tab, setTab] = useState<'login' | 'register'>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async () => {
        if (!email.trim() || !password.trim()) {
            Alert.alert('Champ manquant', 'Email et mot de passe requis.');
            return;
        }
        if (tab === 'register' && !displayName.trim()) {
            Alert.alert('Champ manquant', 'Entre un pseudo.');
            return;
        }

        setLoading(true);
        try {
            if (tab === 'login') {
                await signIn(email, password);
            } else {
                await signUp(email, password, displayName);
            }
        } catch (e: any) {
            Alert.alert('Erreur', e.message || 'Une erreur est survenue.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <View style={styles.inner}>
                {/* Logo */}
                <Text style={styles.emoji}>🍉</Text>
                <Text style={styles.title}>SUIKA GAME</Text>
                <Text style={styles.subtitle}>Connexion</Text>

                {/* Tabs */}
                <View style={styles.tabRow}>
                    <TouchableOpacity
                        style={[styles.tab, tab === 'login' && styles.tabActive]}
                        onPress={() => setTab('login')}
                    >
                        <Text style={[styles.tabText, tab === 'login' && styles.tabTextActive]}>
                            Connexion
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, tab === 'register' && styles.tabActive]}
                        onPress={() => setTab('register')}
                    >
                        <Text style={[styles.tabText, tab === 'register' && styles.tabTextActive]}>
                            Créer un compte
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Form */}
                <View style={styles.form}>
                    {tab === 'register' && (
                        <TextInput
                            style={styles.input}
                            placeholder="Pseudo"
                            placeholderTextColor="#B0927A"
                            value={displayName}
                            onChangeText={setDisplayName}
                            autoCapitalize="words"
                        />
                    )}
                    <TextInput
                        style={styles.input}
                        placeholder="Email"
                        placeholderTextColor="#B0927A"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                    />
                    <TextInput
                        style={styles.input}
                        placeholder="Mot de passe"
                        placeholderTextColor="#B0927A"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                    />

                    <TouchableOpacity
                        style={[styles.button, loading && { opacity: 0.6 }]}
                        onPress={handleSubmit}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#FFF" />
                        ) : (
                            <Text style={styles.buttonText}>
                                {tab === 'login' ? 'SE CONNECTER' : 'CRÉER LE COMPTE'}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFF8F0',
    },
    inner: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
    },
    emoji: {
        fontSize: 72,
        marginBottom: 8,
    },
    title: {
        fontSize: 40,
        fontWeight: '900',
        color: '#D32F2F',
        letterSpacing: 2,
    },
    subtitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#8B4513',
        marginBottom: 32,
    },
    tabRow: {
        flexDirection: 'row',
        backgroundColor: '#F0E6D2',
        borderRadius: 12,
        padding: 4,
        marginBottom: 28,
        width: '100%',
    },
    tab: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: 'center',
    },
    tabActive: {
        backgroundColor: '#FFF',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    tabText: {
        color: '#A0522D',
        fontWeight: '600',
        fontSize: 14,
    },
    tabTextActive: {
        color: '#D32F2F',
        fontWeight: '800',
    },
    form: {
        width: '100%',
        gap: 14,
    },
    input: {
        backgroundColor: '#FFF',
        borderRadius: 12,
        padding: 16,
        fontSize: 16,
        color: '#3E2008',
        borderWidth: 1.5,
        borderColor: '#E0CCB8',
        fontWeight: '500',
    },
    button: {
        backgroundColor: '#FF6347',
        paddingVertical: 18,
        borderRadius: 14,
        alignItems: 'center',
        marginTop: 6,
        shadowColor: '#FF6347',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    buttonText: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 1,
    },
});
