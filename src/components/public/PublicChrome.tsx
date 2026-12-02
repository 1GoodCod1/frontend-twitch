import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { StrogoLogo } from '../StrogoLogo';
import { ThemeCustomizerButton } from '../ThemeCustomizer';
import { useAppearanceStore } from '../../store/appearanceStore';

/**
 * Каркас публичных страниц: шапка-пилюля, подвал.
 * Наполнение страницы собирают сами из токенов theme/publicUi.
 */

const WIDTHS = {
  md: 'max-w-3xl',
  lg: 'max-w-5xl',
  xl: 'max-w-6xl',
  wide: 'max-w-[1440px]',
  /** Профиль / длинные списки — почти вся ширина монитора */
  full: 'max-w-[min(1720px,calc(100%-2.5rem))]',
} as const;

type Width = keyof typeof WIDTHS;

interface PlexusNode {
  /** Базовые координаты (0..1 от ширины/высоты экрана) */
  x: number;
  y: number;
  /** Радиус точки в px */
  r: number;
  /** Яркость точки (0..1) */
  alpha: number;
  /** Амплитуда и фаза плавного дрейфа */
  ampX: number;
  ampY: number;
  speed: number;
  phase: number;
}

interface PlexusTriangle {
  a: number;
  b: number;
  c: number;
  /** Прозрачность грани (0.012..0.075) */
  fillAlpha: number;
  /** Прозрачность рёбер треугольника */
  edgeAlpha?: number;
}

interface PlexusEdge {
  a: number;
  b: number;
  alpha: number;
}

/**
 * Геометрия созвездий / полигональной паутины (Plexus / Low-Poly Constellation):
 * - Кластеры 3D-граней (треугольники разной прозрачности + тонкие линии + яркие узлы)
 * - Открытые цепочки созвездий и одиночные фоновые точки
 */
const PLEXUS_NODES: PlexusNode[] = [
  // === Кластер 0..6: Верхний левый 3D-полигон (0..6) ===
  { x: 0.032, y: 0.148, r: 2.1, alpha: 0.42, ampX: 6, ampY: 5, speed: 0.38, phase: 0.2 }, // 0
  { x: 0.088, y: 0.032, r: 1.8, alpha: 0.34, ampX: 5, ampY: 6, speed: 0.32, phase: 1.1 }, // 1
  { x: 0.072, y: 0.142, r: 2.6, alpha: 0.56, ampX: 7, ampY: 5, speed: 0.41, phase: 2.0 }, // 2 (яркий узел)
  { x: 0.116, y: 0.130, r: 2.5, alpha: 0.52, ampX: 6, ampY: 6, speed: 0.35, phase: 3.1 }, // 3 (яркий узел)
  { x: 0.084, y: 0.186, r: 2.2, alpha: 0.46, ampX: 5, ampY: 7, speed: 0.39, phase: 4.2 }, // 4
  { x: 0.138, y: 0.244, r: 1.5, alpha: 0.26, ampX: 7, ampY: 6, speed: 0.30, phase: 5.0 }, // 5 (хвост вниз-вправо)
  { x: 0.178, y: 0.242, r: 2.8, alpha: 0.62, ampX: 4, ampY: 4, speed: 0.28, phase: 0.8 }, // 6 (яркая точка у 4 лота)

  // === Кластер 7..13: Верхне-центральное созвездие и треугольник в центре ===
  { x: 0.436, y: 0.056, r: 1.6, alpha: 0.30, ampX: 6, ampY: 5, speed: 0.31, phase: 1.4 }, // 7
  { x: 0.462, y: 0.114, r: 1.9, alpha: 0.36, ampX: 7, ampY: 6, speed: 0.36, phase: 2.5 }, // 8
  { x: 0.382, y: 0.188, r: 1.5, alpha: 0.25, ampX: 6, ampY: 7, speed: 0.29, phase: 3.7 }, // 9
  { x: 0.518, y: 0.248, r: 2.3, alpha: 0.48, ampX: 6, ampY: 6, speed: 0.34, phase: 0.5 }, // 10 (вершина центр. треугольника)
  { x: 0.495, y: 0.332, r: 1.7, alpha: 0.30, ampX: 5, ampY: 6, speed: 0.37, phase: 1.9 }, // 11
  { x: 0.562, y: 0.314, r: 1.8, alpha: 0.32, ampX: 7, ampY: 5, speed: 0.33, phase: 2.8 }, // 12
  { x: 0.624, y: 0.296, r: 1.5, alpha: 0.22, ampX: 6, ampY: 5, speed: 0.30, phase: 4.1 }, // 13

  // === Кластер 14..28: Правый большой 3D-кристалл / полигональная сеть ===
  { x: 0.786, y: 0.144, r: 1.9, alpha: 0.38, ampX: 6, ampY: 5, speed: 0.33, phase: 0.3 }, // 14 (верх-лево)
  { x: 0.842, y: 0.166, r: 1.8, alpha: 0.34, ampX: 7, ampY: 6, speed: 0.36, phase: 1.2 }, // 15 (верх-право)
  { x: 0.781, y: 0.210, r: 2.7, alpha: 0.58, ampX: 5, ampY: 5, speed: 0.40, phase: 2.1 }, // 16 (центральный яркий хаб 1)
  { x: 0.768, y: 0.216, r: 2.2, alpha: 0.48, ampX: 5, ampY: 5, speed: 0.39, phase: 2.3 }, // 17 (парный узел рядом с хабом)
  { x: 0.722, y: 0.268, r: 2.1, alpha: 0.40, ampX: 6, ampY: 6, speed: 0.34, phase: 3.4 }, // 18 (левый выступ)
  { x: 0.776, y: 0.258, r: 2.0, alpha: 0.42, ampX: 6, ampY: 5, speed: 0.37, phase: 4.0 }, // 19 (внутренний нижний узел)
  { x: 0.818, y: 0.262, r: 1.9, alpha: 0.38, ampX: 5, ampY: 6, speed: 0.35, phase: 4.8 }, // 20 (средний правый узел)
  { x: 0.844, y: 0.308, r: 3.1, alpha: 0.66, ampX: 6, ampY: 6, speed: 0.32, phase: 5.5 }, // 21 (главный яркий узел справа-внизу)
  { x: 0.916, y: 0.328, r: 1.8, alpha: 0.32, ampX: 7, ampY: 5, speed: 0.29, phase: 0.9 }, // 22 (дальний правый луч)
  { x: 0.706, y: 0.402, r: 1.9, alpha: 0.36, ampX: 6, ampY: 6, speed: 0.35, phase: 1.7 }, // 23 (нижне-левая база треугольника)
  { x: 0.752, y: 0.408, r: 2.6, alpha: 0.56, ampX: 5, ampY: 6, speed: 0.38, phase: 2.6 }, // 24 (нижне-левая яркая точка)
  { x: 0.732, y: 0.356, r: 1.7, alpha: 0.32, ampX: 5, ampY: 5, speed: 0.36, phase: 3.2 }, // 25 (промежуточный узел)
  { x: 0.845, y: 0.386, r: 2.0, alpha: 0.40, ampX: 6, ampY: 6, speed: 0.34, phase: 4.4 }, // 26 (нижний правый подвес)
  { x: 0.888, y: 0.398, r: 1.9, alpha: 0.36, ampX: 7, ampY: 5, speed: 0.31, phase: 5.1 }, // 27
  { x: 0.865, y: 0.438, r: 1.7, alpha: 0.30, ampX: 6, ampY: 7, speed: 0.33, phase: 5.9 }, // 28

  // === Кластер 29..43: Нижний левый крупный полигональный массив ===
  { x: 0.132, y: 0.592, r: 1.9, alpha: 0.36, ampX: 6, ampY: 6, speed: 0.32, phase: 0.4 }, // 29 (верхний пик)
  { x: 0.006, y: 0.712, r: 1.8, alpha: 0.34, ampX: 5, ampY: 6, speed: 0.30, phase: 1.3 }, // 30 (крайний левый)
  { x: 0.022, y: 0.742, r: 2.1, alpha: 0.42, ampX: 5, ampY: 5, speed: 0.35, phase: 2.2 }, // 31
  { x: 0.105, y: 0.728, r: 2.2, alpha: 0.44, ampX: 6, ampY: 6, speed: 0.37, phase: 3.0 }, // 32 (центральный левый хаб)
  { x: 0.172, y: 0.715, r: 2.0, alpha: 0.38, ampX: 6, ampY: 5, speed: 0.34, phase: 3.8 }, // 33
  { x: 0.228, y: 0.722, r: 1.8, alpha: 0.32, ampX: 7, ampY: 6, speed: 0.31, phase: 4.5 }, // 34
  { x: 0.068, y: 0.852, r: 1.9, alpha: 0.36, ampX: 6, ampY: 6, speed: 0.36, phase: 5.2 }, // 35
  { x: 0.015, y: 0.915, r: 1.7, alpha: 0.30, ampX: 5, ampY: 5, speed: 0.29, phase: 0.7 }, // 36
  { x: 0.146, y: 0.836, r: 3.2, alpha: 0.68, ampX: 5, ampY: 5, speed: 0.33, phase: 1.6 }, // 37 (очень яркий узел внизу слева)
  { x: 0.188, y: 0.842, r: 2.4, alpha: 0.50, ampX: 6, ampY: 6, speed: 0.38, phase: 2.4 }, // 38
  { x: 0.098, y: 0.912, r: 2.0, alpha: 0.40, ampX: 6, ampY: 5, speed: 0.35, phase: 3.3 }, // 39
  { x: 0.175, y: 0.945, r: 2.2, alpha: 0.45, ampX: 5, ampY: 6, speed: 0.32, phase: 4.1 }, // 40
  { x: 0.215, y: 0.985, r: 1.8, alpha: 0.34, ampX: 6, ampY: 5, speed: 0.30, phase: 4.9 }, // 41
  { x: 0.072, y: 0.978, r: 1.7, alpha: 0.28, ampX: 5, ampY: 5, speed: 0.34, phase: 5.6 }, // 42
  { x: 0.252, y: 0.885, r: 1.6, alpha: 0.26, ampX: 6, ampY: 6, speed: 0.31, phase: 0.9 }, // 43

  // === Кластер 44..58: Центральные и нижне-центральные диагональные цепочки созвездий ===
  { x: 0.600, y: 0.470, r: 2.8, alpha: 0.58, ampX: 6, ampY: 5, speed: 0.33, phase: 1.0 }, // 44 (яркая вершина диагонали, ряд 9)
  { x: 0.555, y: 0.525, r: 2.4, alpha: 0.52, ampX: 5, ampY: 6, speed: 0.36, phase: 2.1 }, // 45 (ряд 10)
  { x: 0.528, y: 0.562, r: 2.0, alpha: 0.42, ampX: 6, ampY: 5, speed: 0.34, phase: 3.0 }, // 46 (ряд 11)
  { x: 0.462, y: 0.652, r: 1.7, alpha: 0.32, ampX: 6, ampY: 6, speed: 0.31, phase: 4.2 }, // 47 (ряд 13)
  { x: 0.712, y: 0.565, r: 2.2, alpha: 0.44, ampX: 5, ampY: 6, speed: 0.35, phase: 1.5 }, // 48 (правая пара, верх)
  { x: 0.696, y: 0.635, r: 1.6, alpha: 0.28, ampX: 6, ampY: 5, speed: 0.32, phase: 2.7 }, // 49 (правая пара, низ)
  { x: 0.482, y: 0.712, r: 2.0, alpha: 0.40, ampX: 6, ampY: 6, speed: 0.34, phase: 0.6 }, // 50 (нижнее созвездие, верх)
  { x: 0.542, y: 0.758, r: 2.6, alpha: 0.56, ampX: 5, ampY: 5, speed: 0.37, phase: 1.8 }, // 51 (яркий узел, ряд 15)
  { x: 0.588, y: 0.805, r: 2.1, alpha: 0.44, ampX: 6, ampY: 6, speed: 0.33, phase: 2.9 }, // 52 (ряд 16)
  { x: 0.562, y: 0.902, r: 2.2, alpha: 0.46, ampX: 5, ampY: 6, speed: 0.35, phase: 3.9 }, // 53 (ряд 18)
  { x: 0.535, y: 0.958, r: 2.5, alpha: 0.52, ampX: 6, ampY: 5, speed: 0.31, phase: 4.7 }, // 54 (ряд 19)
  { x: 0.578, y: 0.992, r: 1.8, alpha: 0.34, ampX: 5, ampY: 5, speed: 0.29, phase: 5.4 }, // 55
  { x: 0.448, y: 0.838, r: 1.8, alpha: 0.34, ampX: 6, ampY: 6, speed: 0.36, phase: 1.2 }, // 56 (левое крыло нижнего созвездия)
  { x: 0.388, y: 0.892, r: 1.7, alpha: 0.30, ampX: 6, ampY: 5, speed: 0.32, phase: 2.3 }, // 57
  { x: 0.478, y: 0.915, r: 1.9, alpha: 0.36, ampX: 5, ampY: 6, speed: 0.34, phase: 3.5 }, // 58

  // === Кластер 59..64: Акцентный кластер в правом нижнем углу ===
  { x: 0.885, y: 0.765, r: 1.9, alpha: 0.34, ampX: 6, ampY: 6, speed: 0.32, phase: 0.8 }, // 59
  { x: 0.935, y: 0.725, r: 2.2, alpha: 0.42, ampX: 5, ampY: 6, speed: 0.35, phase: 1.9 }, // 60
  { x: 0.918, y: 0.828, r: 2.5, alpha: 0.50, ampX: 6, ampY: 5, speed: 0.37, phase: 3.1 }, // 61
  { x: 0.968, y: 0.812, r: 1.8, alpha: 0.32, ampX: 5, ampY: 5, speed: 0.30, phase: 4.0 }, // 62
  { x: 0.872, y: 0.895, r: 1.7, alpha: 0.28, ampX: 6, ampY: 6, speed: 0.33, phase: 5.2 }, // 63
  { x: 0.942, y: 0.918, r: 2.0, alpha: 0.38, ampX: 6, ampY: 5, speed: 0.31, phase: 0.3 }, // 64

  // === Одиночные фоновые звёзды / точки (65..100) ===
  { x: 0.246, y: 0.515, r: 2.1, alpha: 0.44, ampX: 4, ampY: 4, speed: 0.25, phase: 0.5 },
  { x: 0.296, y: 0.592, r: 1.7, alpha: 0.32, ampX: 4, ampY: 5, speed: 0.27, phase: 1.4 },
  { x: 0.798, y: 0.658, r: 2.0, alpha: 0.38, ampX: 5, ampY: 4, speed: 0.26, phase: 2.2 },
  { x: 0.742, y: 0.835, r: 1.6, alpha: 0.28, ampX: 4, ampY: 5, speed: 0.24, phase: 3.1 },
  { x: 0.632, y: 0.865, r: 1.8, alpha: 0.32, ampX: 5, ampY: 4, speed: 0.28, phase: 4.0 },
  { x: 0.335, y: 0.945, r: 1.7, alpha: 0.30, ampX: 4, ampY: 4, speed: 0.23, phase: 4.8 },
  { x: 0.238, y: 0.978, r: 1.5, alpha: 0.26, ampX: 3, ampY: 4, speed: 0.25, phase: 5.5 },
  { x: 0.192, y: 0.132, r: 1.3, alpha: 0.20, ampX: 4, ampY: 4, speed: 0.22, phase: 0.9 },
  { x: 0.285, y: 0.082, r: 1.4, alpha: 0.22, ampX: 5, ampY: 4, speed: 0.26, phase: 1.7 },
  { x: 0.342, y: 0.295, r: 1.3, alpha: 0.18, ampX: 4, ampY: 5, speed: 0.24, phase: 2.6 },
  { x: 0.215, y: 0.368, r: 1.5, alpha: 0.22, ampX: 4, ampY: 4, speed: 0.27, phase: 3.4 },
  { x: 0.052, y: 0.385, r: 1.4, alpha: 0.20, ampX: 5, ampY: 4, speed: 0.23, phase: 4.3 },
  { x: 0.088, y: 0.495, r: 1.3, alpha: 0.18, ampX: 4, ampY: 5, speed: 0.25, phase: 5.1 },
  { x: 0.395, y: 0.425, r: 1.4, alpha: 0.22, ampX: 4, ampY: 4, speed: 0.28, phase: 0.4 },
  { x: 0.655, y: 0.118, r: 1.5, alpha: 0.24, ampX: 5, ampY: 4, speed: 0.24, phase: 1.3 },
  { x: 0.592, y: 0.175, r: 1.3, alpha: 0.18, ampX: 4, ampY: 4, speed: 0.26, phase: 2.1 },
  { x: 0.935, y: 0.085, r: 1.6, alpha: 0.26, ampX: 4, ampY: 5, speed: 0.25, phase: 3.0 },
  { x: 0.962, y: 0.215, r: 1.4, alpha: 0.20, ampX: 5, ampY: 4, speed: 0.23, phase: 3.9 },
  { x: 0.948, y: 0.535, r: 1.5, alpha: 0.24, ampX: 4, ampY: 4, speed: 0.27, phase: 4.7 },
  { x: 0.838, y: 0.585, r: 1.3, alpha: 0.18, ampX: 4, ampY: 5, speed: 0.22, phase: 5.6 },
  { x: 0.658, y: 0.415, r: 1.4, alpha: 0.20, ampX: 5, ampY: 4, speed: 0.25, phase: 0.7 },
  { x: 0.358, y: 0.745, r: 1.5, alpha: 0.22, ampX: 4, ampY: 4, speed: 0.24, phase: 1.6 },
  { x: 0.772, y: 0.935, r: 1.6, alpha: 0.25, ampX: 4, ampY: 5, speed: 0.26, phase: 2.8 },
];

const PLEXUS_TRIANGLES: PlexusTriangle[] = [
  // Верхний левый 3D-полигон
  { a: 0, b: 1, c: 2, fillAlpha: 0.046, edgeAlpha: 0.14 },
  { a: 1, b: 2, c: 3, fillAlpha: 0.062, edgeAlpha: 0.17 },
  { a: 0, b: 2, c: 4, fillAlpha: 0.034, edgeAlpha: 0.13 },
  { a: 2, b: 3, c: 4, fillAlpha: 0.052, edgeAlpha: 0.16 },

  // Центральный лёгкий треугольник (в районе 5-го ряда)
  { a: 10, b: 11, c: 12, fillAlpha: 0.025, edgeAlpha: 0.10 },

  // Правый большой 3D-кристалл (разная яркость смежных граней для эффекта объёма)
  { a: 14, b: 15, c: 16, fillAlpha: 0.044, edgeAlpha: 0.13 },
  { a: 14, b: 16, c: 18, fillAlpha: 0.032, edgeAlpha: 0.12 },
  { a: 15, b: 16, c: 20, fillAlpha: 0.056, edgeAlpha: 0.15 },
  { a: 16, b: 18, c: 19, fillAlpha: 0.068, edgeAlpha: 0.18 },
  { a: 16, b: 19, c: 20, fillAlpha: 0.048, edgeAlpha: 0.16 },
  { a: 19, b: 20, c: 21, fillAlpha: 0.062, edgeAlpha: 0.18 },
  { a: 15, b: 20, c: 21, fillAlpha: 0.036, edgeAlpha: 0.13 },
  { a: 20, b: 21, c: 22, fillAlpha: 0.022, edgeAlpha: 0.10 },
  // Левый нижний луч кристалла
  { a: 18, b: 19, c: 25, fillAlpha: 0.028, edgeAlpha: 0.11 },
  { a: 18, b: 23, c: 25, fillAlpha: 0.024, edgeAlpha: 0.12 },
  { a: 23, b: 24, c: 25, fillAlpha: 0.038, edgeAlpha: 0.15 },
  // Правый нижний подвес кристалла
  { a: 21, b: 26, c: 27, fillAlpha: 0.045, edgeAlpha: 0.14 },
  { a: 26, b: 27, c: 28, fillAlpha: 0.030, edgeAlpha: 0.12 },

  // Нижний левый полигональный массив
  { a: 29, b: 32, c: 33, fillAlpha: 0.032, edgeAlpha: 0.11 },
  { a: 30, b: 31, c: 35, fillAlpha: 0.038, edgeAlpha: 0.13 },
  { a: 31, b: 32, c: 35, fillAlpha: 0.028, edgeAlpha: 0.11 },
  { a: 32, b: 35, c: 37, fillAlpha: 0.048, edgeAlpha: 0.14 },
  { a: 32, b: 33, c: 37, fillAlpha: 0.058, edgeAlpha: 0.16 },
  { a: 33, b: 37, c: 38, fillAlpha: 0.064, edgeAlpha: 0.17 },
  { a: 33, b: 34, c: 38, fillAlpha: 0.030, edgeAlpha: 0.11 },
  { a: 35, b: 36, c: 39, fillAlpha: 0.026, edgeAlpha: 0.10 },
  { a: 35, b: 37, c: 39, fillAlpha: 0.042, edgeAlpha: 0.14 },
  { a: 37, b: 38, c: 40, fillAlpha: 0.052, edgeAlpha: 0.15 },
  { a: 37, b: 39, c: 40, fillAlpha: 0.036, edgeAlpha: 0.13 },
  { a: 39, b: 40, c: 42, fillAlpha: 0.028, edgeAlpha: 0.11 },
  { a: 38, b: 40, c: 41, fillAlpha: 0.034, edgeAlpha: 0.12 },

  // Нижнее центральное созвездие (боковые грани)
  { a: 50, b: 51, c: 56, fillAlpha: 0.022, edgeAlpha: 0.10 },
  { a: 56, b: 57, c: 58, fillAlpha: 0.026, edgeAlpha: 0.11 },
  { a: 51, b: 52, c: 53, fillAlpha: 0.028, edgeAlpha: 0.12 },
  { a: 53, b: 54, c: 58, fillAlpha: 0.024, edgeAlpha: 0.10 },

  // Правый нижний кластер
  { a: 59, b: 60, c: 61, fillAlpha: 0.036, edgeAlpha: 0.13 },
  { a: 60, b: 61, c: 62, fillAlpha: 0.044, edgeAlpha: 0.14 },
  { a: 59, b: 61, c: 63, fillAlpha: 0.025, edgeAlpha: 0.11 },
  { a: 61, b: 63, c: 64, fillAlpha: 0.032, edgeAlpha: 0.12 },
];

const PLEXUS_EDGES: PlexusEdge[] = [
  // Хвост верхнего левого кластера
  { a: 3, b: 5, alpha: 0.10 },
  { a: 4, b: 5, alpha: 0.09 },
  // Верхне-центральная цепочка
  { a: 7, b: 8, alpha: 0.11 },
  { a: 8, b: 9, alpha: 0.09 },
  // Хвост центрального треугольника
  { a: 12, b: 13, alpha: 0.09 },
  // Дополнительные рёбра правого кристалла
  { a: 16, b: 17, alpha: 0.22 },
  { a: 17, b: 18, alpha: 0.14 },
  { a: 17, b: 19, alpha: 0.15 },
  { a: 21, b: 28, alpha: 0.11 },
  // Дополнительные лучи нижнего левого массива
  { a: 29, b: 34, alpha: 0.08 },
  { a: 38, b: 43, alpha: 0.09 },
  // Центральная диагональная цепочка (ряды 9..13)
  { a: 44, b: 45, alpha: 0.16 },
  { a: 45, b: 46, alpha: 0.15 },
  { a: 46, b: 47, alpha: 0.11 },
  // Короткий сегмент справа от центра
  { a: 48, b: 49, alpha: 0.11 },
  // Нижне-центральная цепочка
  { a: 50, b: 51, alpha: 0.15 },
  { a: 51, b: 52, alpha: 0.14 },
  { a: 52, b: 53, alpha: 0.13 },
  { a: 53, b: 54, alpha: 0.15 },
  { a: 54, b: 55, alpha: 0.12 },
  { a: 56, b: 53, alpha: 0.09 },
];

/** Общий фон всех страниц — всегда ЗА контентом (z-0, pointer-events-none). */
export function PublicBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeId = useAppearanceStore((s) => s.themeId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const plexusRgb =
      getComputedStyle(document.documentElement).getPropertyValue('--stv-plexus-rgb').trim() || '255, 255, 255';

    let animationFrameId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    window.addEventListener('resize', resize);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Предварительно собираем уникальные рёбра из треугольников и дополнительных линий
    const edgeMap = new Map<string, { a: number; b: number; alpha: number }>();
    const addEdge = (u: number, v: number, alpha: number) => {
      const min = Math.min(u, v);
      const max = Math.max(u, v);
      const key = `${min}-${max}`;
      const existing = edgeMap.get(key);
      if (!existing || alpha > existing.alpha) {
        edgeMap.set(key, { a: min, b: max, alpha });
      }
    };

    for (const tri of PLEXUS_TRIANGLES) {
      const ea = tri.edgeAlpha ?? 0.12;
      addEdge(tri.a, tri.b, ea);
      addEdge(tri.b, tri.c, ea);
      addEdge(tri.c, tri.a, ea);
    }
    for (const edge of PLEXUS_EDGES) {
      addEdge(edge.a, edge.b, edge.alpha);
    }
    const allEdges = Array.from(edgeMap.values());

    // Координаты узлов в текущем кадре
    const px = new Float32Array(PLEXUS_NODES.length);
    const py = new Float32Array(PLEXUS_NODES.length);

    const renderFrame = (timeMs: number) => {
      const t = prefersReducedMotion ? 0 : timeMs * 0.001;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // 1. Вычисляем текущие экранные координаты каждого узла
      for (let i = 0; i < PLEXUS_NODES.length; i++) {
        const n = PLEXUS_NODES[i];
        const ox = prefersReducedMotion ? 0 : Math.sin(t * n.speed + n.phase) * n.ampX;
        const oy = prefersReducedMotion ? 0 : Math.cos(t * (n.speed * 0.85) + n.phase * 1.3) * n.ampY;
        px[i] = n.x * width + ox;
        py[i] = n.y * height + oy;
      }

      // 2. Отрисовываем полупрозрачные полигональные грани (треугольники)
      for (let i = 0; i < PLEXUS_TRIANGLES.length; i++) {
        const tri = PLEXUS_TRIANGLES[i];
        // Лёгкое дыхание прозрачности грани при движении
        const shimmer = prefersReducedMotion
          ? 1
          : 0.9 + 0.1 * Math.sin(t * 0.45 + i * 0.9);
        const alpha = tri.fillAlpha * shimmer;

        ctx.beginPath();
        ctx.moveTo(px[tri.a], py[tri.a]);
        ctx.lineTo(px[tri.b], py[tri.b]);
        ctx.lineTo(px[tri.c], py[tri.c]);
        ctx.closePath();
        ctx.fillStyle = `rgba(${plexusRgb}, ${alpha.toFixed(4)})`;
        ctx.fill();
      }

      // 3. Отрисовываем тонкие соединительные линии созвездий
      ctx.lineWidth = 0.85;
      for (let i = 0; i < allEdges.length; i++) {
        const e = allEdges[i];
        ctx.beginPath();
        ctx.moveTo(px[e.a], py[e.a]);
        ctx.lineTo(px[e.b], py[e.b]);
        ctx.strokeStyle = `rgba(${plexusRgb}, ${e.alpha.toFixed(3)})`;
        ctx.stroke();
      }

      // 4. Отрисовываем узлы (точки) и мягкий ореол у самых ярких вершин
      for (let i = 0; i < PLEXUS_NODES.length; i++) {
        const n = PLEXUS_NODES[i];
        const x = px[i];
        const y = py[i];

        if (n.alpha >= 0.48) {
          ctx.beginPath();
          ctx.arc(x, y, n.r * 2.1, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${plexusRgb}, ${(n.alpha * 0.14).toFixed(3)})`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(x, y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${plexusRgb}, ${n.alpha.toFixed(3)})`;
        ctx.fill();
      }

      ctx.restore();

      if (!prefersReducedMotion) {
        animationFrameId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(0);

    return () => {
      window.removeEventListener('resize', resize);
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, [themeId]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-canvas" aria-hidden>
      {/* Мягкая студийная глубина фона с двойной подсветкой выбранной палитры */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{
          background: [
            'radial-gradient(ellipse 56% 42% at 14% 0%, var(--stv-backdrop-glow, rgba(255, 138, 51, 0.16)) 0%, transparent 72%)',
            'radial-gradient(ellipse 48% 42% at 88% 92%, var(--stv-backdrop-glow-alt, rgba(255, 138, 51, 0.08)) 0%, transparent 72%)',
            'radial-gradient(ellipse 85% 75% at 55% 45%, var(--stv-backdrop-center, #1F1F1F) 0%, var(--color-canvas, #1B1B1B) 100%)',
          ].join(', '),
        }}
      />

      {/* Полигональная сеть созвездий (точки + линии + полупрозрачные треугольники) */}
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </div>
  );
}

export function PublicPage({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`vl relative min-h-screen overflow-x-hidden ${className}`}>
      <PublicBackdrop />
      <div className="relative z-10 flex min-h-screen flex-col">{children}</div>
    </div>
  );
}

export function Container({
  children,
  width = 'lg',
  className = '',
}: {
  children: ReactNode;
  width?: Width;
  className?: string;
}) {
  return <div className={`mx-auto w-full ${WIDTHS[width]} px-5 sm:px-8 ${className}`}>{children}</div>;
}

/** Шапка: логотип слева, действия справа, снизу мягкая грань. */
export function PublicNav({
  children,
  width = 'lg',
  logoSize = 'md',
}: {
  children?: ReactNode;
  width?: Width;
  logoSize?: 'sm' | 'md' | 'lg';
}) {
  return (
    <header className="vl-topline sticky top-0 z-50 border-b border-mist/[0.06] bg-dusk/85 backdrop-blur-md">
      <Container width={width}>
        <div className="flex h-[70px] items-center justify-between gap-4">
          <StrogoLogo to="/" size={logoSize} tone="soft" />
          <div className="flex items-center gap-2.5 sm:gap-4">
            <ThemeCustomizerButton />
            {children}
          </div>
        </div>
      </Container>
    </header>
  );
}

/** Ссылка в шапке. */
export function NavLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="hidden rounded-full px-3 py-1.5 text-sm text-haze transition-colors hover:bg-mist/[0.05] hover:text-mist sm:inline-block"
    >
      {children}
    </Link>
  );
}

/** Номер рубрики в кружке + название секции. */
export function SectionLabel({ n, children }: { n: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-peach/15 font-num text-[11px] text-peach">
        {n}
      </span>
      <span className="font-num text-[11px] uppercase tracking-[0.2em] text-shade">{children}</span>
    </div>
  );
}

/** Мягкая разделительная линия. */
export function Rule({ className = '' }: { className?: string }) {
  return <div className={`h-px w-full bg-mist/[0.07] ${className}`} aria-hidden />;
}

export function PublicFooter({
  children,
  width = 'lg',
}: {
  children: ReactNode;
  width?: Width;
}) {
  return (
    <footer className="mt-auto">
      <Container width={width}>
        <Rule />
        <div className="flex flex-col items-center justify-between gap-4 py-8 text-center text-[13px] text-shade sm:flex-row sm:text-left">
          {children}
        </div>
      </Container>
    </footer>
  );
}
