import React, { useEffect } from 'react';
import { Stack, router, useSegments } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from '../context/AuthContext';

function RootNavigator() {
    const { user, loading } = useAuth();
    const segments = useSegments();

    useEffect(() => {
        if (loading) return;

        const onLoginScreen = segments[0] === 'login';

        if (!user && !onLoginScreen) {
            // Non connecté et pas sur /login → on redirige
            router.replace('/login');
        } else if (user && onLoginScreen) {
            // Connecté mais sur /login → on redirige vers l'accueil
            router.replace('/');
        }
    }, [user, loading, segments]);

    if (loading) {
        return (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF8F0' }}>
                <ActivityIndicator size="large" color="#FF6347" />
            </View>
        );
    }

    return (
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="explore" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="leaderboard" />
            <Stack.Screen name="login" />
        </Stack>
    );
}

export default function RootLayout() {
    return (
        <AuthProvider>
            <View style={{ flex: 1, backgroundColor: '#FFF8F0' }}>
                <View style={{ flex: 1, width: '100%', maxWidth: 500, alignSelf: 'center', backgroundColor: '#FFF8F0', overflow: 'hidden' }}>
                    <RootNavigator />
                </View>
            </View>
        </AuthProvider>
    );
}