import type { Point2D } from './protocol';
import { WebConstants } from './constants';

export function drawPattern(canvas: HTMLCanvasElement, points: Point2D[]): void {
  const preview = WebConstants.patternPreview;
  const size = preview.canvasSize;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  if (points.length < 2) return;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = (size - 2 * preview.padding) / span;
  const offsetX = (size - (maxX - minX) * scale) / 2;
  const offsetY = (size - (maxY - minY) * scale) / 2;
  const toCanvasX = (point: Point2D) => offsetX + (point.x - minX) * scale;
  const toCanvasY = (point: Point2D) => size - offsetY - (point.y - minY) * scale;

  ctx.strokeStyle = preview.strokeColor;
  ctx.lineWidth = preview.lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(toCanvasX(points[0]), toCanvasY(points[0]));
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(toCanvasX(points[i]), toCanvasY(points[i]));
  }
  ctx.stroke();

  ctx.fillStyle = preview.startDotColor;
  ctx.beginPath();
  ctx.arc(toCanvasX(points[0]), toCanvasY(points[0]), preview.startDotRadius, 0, 2 * Math.PI);
  ctx.fill();
}
