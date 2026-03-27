import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    FlatList,
    Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { getLeaderboard } from '../services/gameService';
import { useAuth } from '../context/AuthContext';

type Entry = { id: string; displayName: string; avatarUrl?: string; highscore: number };

const MEDALS = ['🥇', '🥈', '🥉'];

export default function LeaderboardScreen() {
    const { user } = useAuth();
    const [entries, setEntries] = useState<Entry[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const data = await getLeaderboard();
                setEntries(data);
            } catch (e) {
                console.log('Error loading leaderboard', e);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.topBar}>
                <Link href="/" asChild>
                    <TouchableOpacity style={styles.backButton}>
                        <Text style={styles.backButtonText} allowFontScaling={false}>← Menu</Text>
                    </TouchableOpacity>
                </Link>
                <Text style={styles.headerTitle} allowFontScaling={false}>🏆 LEADERBOARD</Text>
                <View style={{ width: 70 }} />
            </View>

            {loading ? (
                <ActivityIndicator color="#FF6347" style={{ marginTop: 60 }} size="large" />
            ) : entries.length === 0 ? (
                <View style={styles.emptyState}>
                    <Text style={styles.emptyEmoji}>🍉</Text>
                    <Text style={styles.emptyText}>Aucun score pour le moment !</Text>
                    <Text style={styles.emptySubtext}>Joue une partie pour apparaître ici.</Text>
                </View>
            ) : (
                <FlatList
                    data={entries}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.list}
                    renderItem={({ item, index }) => {
                        const isMe = item.id === user?.id;
                        return (
                            <View style={[styles.row, isMe && styles.rowMe]}>
                                <Text style={styles.rank} allowFontScaling={false}>
                                    {index < 3 ? MEDALS[index] : `#${index + 1}`}
                                </Text>
                                <Image
                                    source={{ uri: item.avatarUrl || 'https://api.dicebear.com/7.x/bottts/png?seed=fallback' }}
                                    style={styles.avatar}
                                />
                                <Text style={[styles.name, isMe && styles.nameMe]} allowFontScaling={false}>
                                    {item.displayName}{isMe ? ' (toi)' : ''}
                                </Text>
                                <Text style={styles.score} allowFontScaling={false}>
                                    {item.highscore.toLocaleString()}
                                </Text>
                            </View>
                        );
                    }}
                />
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
        paddingBottom: 14,
    },
    backButton: {
        backgroundColor: '#6D4C41',
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 10,
    },
    backButtonText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
    headerTitle: { fontSize: 20, fontWeight: '900', color: '#D32F2F', letterSpacing: 1 },
    list: { paddingHorizontal: 16, paddingBottom: 30 },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF',
        borderRadius: 14,
        padding: 16,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#F0E6D2',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
        elevation: 3,
    },
    rowMe: {
        borderColor: '#FF6347',
        borderWidth: 2,
        backgroundColor: '#FFF5F2',
    },
    rank: { fontSize: 22, width: 44 },
    avatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        marginRight: 10,
        backgroundColor: '#F0E6D2',
    },
    name: { flex: 1, fontSize: 16, fontWeight: '700', color: '#3E2008' },
    nameMe: { color: '#D32F2F' },
    score: { fontSize: 18, fontWeight: '900', color: '#FF6347' },
    emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    emptyEmoji: { fontSize: 64, marginBottom: 16 },
    emptyText: { fontSize: 18, fontWeight: '800', color: '#6D4C41', marginBottom: 8 },
    emptySubtext: { fontSize: 14, color: '#A0522D' },
});
