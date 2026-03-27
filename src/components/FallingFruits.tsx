import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Dimensions } from 'react-native';

const windowDims = Dimensions.get('window');
const width = Math.min(windowDims.width, 500);
const height = windowDims.height;

const FRUITS = ['🍒', '🍓', '🍇', '🍋', '🍊', '🍎', '🍐', '🍑', '🍍', '🍈', '🍉'];

interface FruitProps {
    emoji: string;
    delay: number;
    duration: number;
    startX: number;
    size: number;
}

const FallingFruit: React.FC<FruitProps> = ({ emoji, delay, duration, startX, size }) => {
    const translateY = useRef(new Animated.Value(-100)).current;
    const rotate = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const fall = Animated.timing(translateY, {
            toValue: height + 100,
            duration: duration,
            delay: delay,
            useNativeDriver: true,
        });

        const spin = Animated.timing(rotate, {
            toValue: 1,
            duration: duration,
            delay: delay,
            useNativeDriver: true,
        });

        Animated.loop(
            Animated.parallel([fall, spin])
        ).start();
    }, [duration, delay, rotate, translateY]);

    const spinInterpolation = rotate.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    return (
        <Animated.Text
            style={[
                styles.fruit,
                {
                    left: startX,
                    fontSize: size,
                    transform: [
                        { translateY },
                        { rotate: spinInterpolation }
                    ],
                },
            ]}
            allowFontScaling={false}
        >
            {emoji}
        </Animated.Text>
    );
};

export default function FallingFruitsConfig() {
    // Generate some random fruits
    const fruits = React.useMemo(() => {
        return Array.from({ length: 15 }).map((_, i) => ({
            id: i,
            emoji: FRUITS[Math.floor(Math.random() * FRUITS.length)],
            delay: Math.random() * 5000,
            duration: 4000 + Math.random() * 4000,
            startX: Math.random() * width,
            size: 20 + Math.random() * 30, // Entre 20 et 50 de taille
        }));
    }, []);

    return (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {fruits.map((fruit) => (
                <FallingFruit
                    key={fruit.id}
                    emoji={fruit.emoji}
                    delay={fruit.delay}
                    duration={fruit.duration}
                    startX={fruit.startX}
                    size={fruit.size}
                />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    fruit: {
        position: 'absolute',
        top: 0,
    },
});
