import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useFocusEffect, router } from 'expo-router';
import AsyncStorage from '../utils/storage';
import { useAuth } from '../context/AuthContext';
import FallingFruits from '../components/FallingFruits';

export default function HomeScreen() {
    const { user, signOut } = useAuth();
    const [hasSave, setHasSave] = useState(false);

    useFocusEffect(
        useCallback(() => {
            AsyncStorage.getItem('suika_save_game')
                .then(save => {
                    setHasSave(!!save);
                })
                .catch(e => console.warn('Error checking save state', e));
        }, [])
    );

    const handleNewGame = async () => {
        try {
            await AsyncStorage.removeItem('suika_save_game');
        } catch (e) {
            console.warn('Error removing old save', e);
        }
        router.push('/explore');
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* L'animation en arrière plan */}
            <FallingFruits />
            
            <View style={styles.content}>
                {/* Header Section */}
                <View style={styles.header}>
                    <Text style={styles.emoji} allowFontScaling={false}>🍉</Text>
                    <Text style={styles.title} allowFontScaling={false}>SUIKA</Text>
                    <Text style={styles.subtitle} allowFontScaling={false}>GAME MOBILE</Text>
                    
                    {user && (
                        <View style={styles.userBadge}>
                            <Image
                                source={{ uri: user.avatarUrl || 'https://api.dicebear.com/7.x/bottts/png?seed=fallback' }}
                                style={styles.smallAvatar}
                            />
                            <Text style={styles.welcomeText} allowFontScaling={false}>
                                Bonjour, {user.displayName} 👋
                            </Text>
                            <TouchableOpacity onPress={signOut} style={styles.logoutBtn}>
                                <Text style={styles.logoutBtnText} allowFontScaling={false}>Quitter</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                {/* Button Section */}
                <View style={styles.footer}>
                    {hasSave ? (
                        <>
                            <Link href="/explore" asChild>
                                <TouchableOpacity activeOpacity={0.7} style={styles.button}>
                                    <Text style={styles.buttonText} allowFontScaling={false}>REPRENDRE</Text>
                                </TouchableOpacity>
                            </Link>
                            <TouchableOpacity activeOpacity={0.7} style={styles.button} onPress={handleNewGame}>
                                <Text style={styles.buttonText} allowFontScaling={false}>NOUVELLE PARTIE</Text>
                            </TouchableOpacity>
                        </>
                    ) : (
                        <Link href="/explore" asChild>
                            <TouchableOpacity activeOpacity={0.7} style={styles.button}>
                                <Text style={styles.buttonText} allowFontScaling={false}>JOUER</Text>
                            </TouchableOpacity>
                        </Link>
                    )}
                    <Link href="/profile" asChild>
                        <TouchableOpacity activeOpacity={0.7} style={styles.secondaryButton}>
                            <Text style={styles.secondaryButtonText} allowFontScaling={false}>📊 PROFIL</Text>
                        </TouchableOpacity>
                    </Link>
                    <Link href="/leaderboard" asChild>
                        <TouchableOpacity activeOpacity={0.7} style={styles.secondaryButton}>
                            <Text style={styles.secondaryButtonText} allowFontScaling={false}>🏆 LEADERBOARD</Text>
                        </TouchableOpacity>
                    </Link>

                    <Text style={styles.version} allowFontScaling={false}>Version 1.0 - Projet Hybride</Text>
                </View>
            </View>
        </SafeAreaView>
    );
}


const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFF8F0',
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingVertical: 50,
    },
    header: {
        alignItems: 'center',
    },
    emoji: {
        fontSize: 100,
        marginBottom: 10,
    },
    title: {
        fontSize: 54,
        fontWeight: '900',
        color: '#D32F2F', 
        letterSpacing: 2,
    },
    subtitle: {
        fontSize: 20,
        fontWeight: '800',
        color: '#6D4C41',
        marginTop: -5,
        letterSpacing: 1,
    },
    welcomeText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#A0522D',
        marginTop: 0,
    },
    userBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12,
        backgroundColor: '#FFF',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#F0E6D2',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    logoutBtn: {
        marginLeft: 12,
        backgroundColor: '#FFEBEE',
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#FFCDD2',
    },
    logoutBtnText: {
        color: '#D32F2F',
        fontSize: 12,
        fontWeight: '700',
    },
    smallAvatar: {
        width: 24,
        height: 24,
        borderRadius: 12,
        marginRight: 8,
        backgroundColor: '#F0E6D2',
    },
    footer: {
        width: '100%',
        alignItems: 'center',
    },
    button: {
        backgroundColor: '#FF6347',
        width: '75%',
        paddingVertical: 18,
        borderRadius: 16,
        alignItems: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        marginBottom: 16,
    },
    buttonText: {
        color: 'white',
        fontSize: 22,
        fontWeight: '900',
        letterSpacing: 1,
    },
    secondaryButton: {
        backgroundColor: '#FFF',
        borderWidth: 2,
        borderColor: '#E0CCB8',
        width: '75%',
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 8,
    },
    secondaryButtonText: {
        color: '#8B4513',
        fontSize: 18,
        fontWeight: '800',
    },
    version: {
        marginTop: 30,
        color: '#A9A9A9',
        fontSize: 12,
        fontWeight: '600',
    }
});