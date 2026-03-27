import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Image, TextInput, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useFocusEffect } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { getUserStats } from '../services/userService';
import { getGameHistory, GameRecord } from '../services/gameService';

export default function ProfileScreen() {
    const { user, signOut, updateProfile, refreshUserAvatar, deleteAccount } = useAuth();
    const [highscore, setHighscore] = useState(0);
    const [gamesPlayed, setGamesPlayed] = useState(0);
    const [highestFruit, setHighestFruit] = useState<{ name: string; emoji: string; level: number }>(
        { name: 'Cerise', emoji: '🍒', level: 0 }
    );
    const [history, setHistory] = useState<GameRecord[]>([]);
    const [loadingStats, setLoadingStats] = useState(false);

    // Mode édition
    const [isEditing, setIsEditing] = useState(false);
    const [editName, setEditName] = useState(user?.displayName || '');
    const [savingProfile, setSavingProfile] = useState(false);

    const loadStats = async () => {
        if (!user) return;
        setLoadingStats(true);
        try {
            const stats = await getUserStats(user.id);
            if (stats) {
                setHighscore(stats.highscore);
                setGamesPlayed(stats.gamesPlayed);
                setHighestFruit(stats.highestFruit);
            }
            const hist = await getGameHistory(user.id);
            setHistory(hist);
        } catch (e) {
            console.log('Error loading stats', e);
        } finally {
            setLoadingStats(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadStats();
        }, [user])
    );

    const handleSignOut = () => {
        Alert.alert('Déconnexion', 'Tu veux vraiment te déconnecter ?', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Oui', style: 'destructive', onPress: signOut },
        ]);
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            'Supprimer le compte',
            'Êtes-vous sûr de vouloir supprimer définitivement votre compte et tout votre historique ? Cette action est irréversible.',
            [
                { text: 'Annuler', style: 'cancel' },
                {
                    text: 'Supprimer',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteAccount();
                        } catch (e: any) {
                            Alert.alert('Erreur', e.message);
                        }
                    },
                },
            ]
        );
    };

    const handleSaveProfile = async () => {
        if (!editName.trim()) {
            Alert.alert('Erreur', 'Le pseudo ne peut pas être vide.');
            return;
        }
        setSavingProfile(true);
        try {
            await updateProfile({ displayName: editName.trim() });
            setIsEditing(false);
        } catch (e: any) {
            Alert.alert('Erreur', 'Impossible de mettre à jour le profil.');
        } finally {
            setSavingProfile(false);
        }
    };

    const handleChangeAvatar = async () => {
        try {
            await refreshUserAvatar();
        } catch (e) {
            Alert.alert('Erreur', "Impossible de changer l'avatar.");
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.topBar}>
                <Link href="/" asChild>
                    <TouchableOpacity style={styles.backButton}>
                        <Text style={styles.backButtonText} allowFontScaling={false}>← Menu</Text>
                    </TouchableOpacity>
                </Link>
                <Text style={styles.headerTitle} allowFontScaling={false}>MON PROFIL</Text>
                <TouchableOpacity style={styles.logoutButton} onPress={handleSignOut}>
                    <Text style={styles.logoutText} allowFontScaling={false}>Quitter</Text>
                </TouchableOpacity>
            </View>

            {loadingStats ? (
                <ActivityIndicator color="#FF6347" style={{ marginTop: 40 }} />
            ) : (
                <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                    {/* Profil info & CRUD */}
                    <View style={styles.profileBox}>
                        <View style={styles.avatarContainer}>
                            <Image
                                source={{ uri: user?.avatarUrl || 'https://api.dicebear.com/7.x/bottts/png?seed=fallback' }}
                                style={styles.avatar}
                            />
                            <TouchableOpacity style={styles.changeAvatarBtn} onPress={handleChangeAvatar}>
                                <Text style={styles.changeAvatarText} allowFontScaling={false}>🎲 Changer</Text>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.infoContainer}>
                            {isEditing ? (
                                <View style={styles.editRow}>
                                    <TextInput
                                        style={styles.input}
                                        value={editName}
                                        onChangeText={setEditName}
                                        placeholder="Nouveau pseudo"
                                        placeholderTextColor="#A0522D"
                                        autoFocus
                                    />
                                    <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile} disabled={savingProfile}>
                                        {savingProfile ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.saveBtnText} allowFontScaling={false}>OK</Text>}
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.cancelBtn} onPress={() => { setIsEditing(false); setEditName(user?.displayName || ''); }}>
                                        <Text style={styles.cancelBtnText} allowFontScaling={false}>X</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <View style={styles.nameRow}>
                                    <Text style={styles.username} allowFontScaling={false}>{user?.displayName}</Text>
                                    <TouchableOpacity style={styles.editIcon} onPress={() => setIsEditing(true)}>
                                        <Text style={styles.editText} allowFontScaling={false}>✏️</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                            <Text style={styles.email} allowFontScaling={false}>{user?.email}</Text>
                        </View>
                    </View>

                    {/* Statistiques */}
                    <View style={styles.statsRow}>
                        <View style={styles.card}>
                            <Text style={styles.cardTitle} allowFontScaling={false}>MEILLEUR SCORE</Text>
                            <Text style={styles.cardValue} allowFontScaling={false}>{highscore}</Text>
                        </View>
                        <View style={styles.card}>
                            <Text style={styles.cardTitle} allowFontScaling={false}>PARTIES</Text>
                            <Text style={styles.cardValue} allowFontScaling={false}>{gamesPlayed}</Text>
                        </View>
                    </View>

                    <View style={styles.fruitCard}>
                        <Text style={styles.cardTitle} allowFontScaling={false}>PLUS GROS FRUIT</Text>
                        <Text style={styles.fruitEmoji} allowFontScaling={false}>{highestFruit.emoji}</Text>
                        <Text style={styles.fruitName} allowFontScaling={false}>{highestFruit.name}</Text>
                    </View>

                    {/* Historique */}
                    {history.length > 0 && (
                        <View style={styles.historyCard}>
                            <Text style={styles.cardTitle} allowFontScaling={false}>DERNIÈRES PARTIES</Text>
                            {history.slice(0, 3).map((g, i) => (
                                <View key={i} style={styles.historyRow}>
                                    <Text style={styles.historyRank} allowFontScaling={false}>#{i + 1}</Text>
                                    <Text style={styles.historyScore} allowFontScaling={false}>{g.score} pts</Text>
                                    <Text style={styles.historyFruit} allowFontScaling={false}>{g.highestFruit.emoji}</Text>
                                </View>
                            ))}
                        </View>
                    )}

                    {/* Supprimer compte */}
                    <TouchableOpacity style={styles.deleteAccountBtn} onPress={handleDeleteAccount}>
                        <Text style={styles.deleteAccountText} allowFontScaling={false}>SUPPRIMER MON COMPTE</Text>
                    </TouchableOpacity>
                </ScrollView>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFF8F0' },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 10,
        paddingHorizontal: 16,
        paddingBottom: 10,
    },
    backButton: {
        backgroundColor: '#6D4C41',
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 10,
    },
    backButtonText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
    logoutButton: {
        borderWidth: 1.5,
        borderColor: '#FF3B30',
        paddingVertical: 7,
        paddingHorizontal: 12,
        borderRadius: 10,
    },
    logoutText: { color: '#FF3B30', fontWeight: '700', fontSize: 13 },
    headerTitle: { fontSize: 20, fontWeight: '900', color: '#D32F2F', letterSpacing: 1 },

    content: { flex: 1, paddingHorizontal: 16 },

    profileBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF',
        padding: 16,
        borderRadius: 16,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 4,
        borderWidth: 1,
        borderColor: '#F0E6D2',
    },
    avatarContainer: {
        alignItems: 'center',
        marginRight: 16,
    },
    avatar: {
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: '#F0E6D2',
    },
    changeAvatarBtn: {
        marginTop: 6,
        backgroundColor: '#F0E6D2',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    changeAvatarText: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#8B4513',
    },
    infoContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    username: {
        fontSize: 22,
        fontWeight: '800',
        color: '#8B4513',
    },
    editIcon: {
        marginLeft: 8,
        padding: 4,
    },
    editText: {
        fontSize: 16,
    },
    email: {
        fontSize: 14,
        color: '#A0522D',
        marginTop: 4,
    },
    editRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    input: {
        flex: 1,
        borderWidth: 1,
        borderColor: '#E0CCB8',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 6,
        fontSize: 16,
        color: '#3E2008',
        backgroundColor: '#FFF8F0',
    },
    saveBtn: {
        backgroundColor: '#4CAF50',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
    },
    saveBtnText: {
        color: '#FFF',
        fontWeight: 'bold',
    },
    cancelBtn: {
        backgroundColor: '#FF3B30',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
    },
    cancelBtnText: {
        color: '#FFF',
        fontWeight: 'bold',
    },

    statsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
    card: {
        flex: 1,
        backgroundColor: '#FFF',
        padding: 16,
        borderRadius: 16,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 4,
        borderWidth: 1,
        borderColor: '#F0E6D2',
    },
    fruitCard: {
        backgroundColor: '#FFF',
        padding: 14,
        borderRadius: 16,
        alignItems: 'center',
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 4,
        borderWidth: 1,
        borderColor: '#F0E6D2',
    },
    historyCard: {
        backgroundColor: '#FFF',
        padding: 14,
        borderRadius: 16,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 4,
        borderWidth: 1,
        borderColor: '#F0E6D2',
    },
    cardTitle: {
        color: '#A0522D',
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 1,
        marginBottom: 6,
    },
    cardValue: { color: '#FF6347', fontSize: 30, fontWeight: '900' },
    fruitEmoji: { fontSize: 42, marginVertical: 4 },
    fruitName: { color: '#6D4C41', fontSize: 16, fontWeight: '700' },
    historyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: '#F0E6D2',
    },
    historyRank: { color: '#A0522D', fontWeight: '800', width: 26, fontSize: 13 },
    historyScore: { flex: 1, color: '#D32F2F', fontWeight: '700', fontSize: 15 },
    historyFruit: { fontSize: 20 },

    deleteAccountBtn: {
        marginTop: 30,
        marginBottom: 20,
        backgroundColor: '#FFF',
        borderWidth: 1.5,
        borderColor: '#FF3B30',
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    deleteAccountText: {
        color: '#FF3B30',
        fontWeight: '800',
        letterSpacing: 0.5,
    },
});
