import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

export interface ListItem {
  id: number;
  title: string;
  subtitle?: string;
  gallery: GalleryImage[];
  price?: number;
}

export interface GalleryImage {
  src: string;
  alt: string;
}

@Component({
  selector: 'app-menu',
  imports: [],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './menu.html',
  styleUrl: './menu.css',
})
export class Menu {

readonly items = signal<ListItem[]>([
    {
      id: 1,
      title: 'Empanada de Piña',
      subtitle: 'Piña',
      price: 20,
      gallery: [
        { src: '/images/empanadasPina.jpg', alt: 'Empanada de Piña pineapple filling' },
      ],
    },
    {
      id: 2,
      title: 'Empanada de Manzana',
      subtitle: 'Manzana',
      price: 20,
      gallery: [
        { src: '/images/empanadasPina.jpg', alt: 'Empanada de Manzana apple filling' },
      ],
    },
    {
      id: 3,
      title: 'Empanada de Guayaba',
      subtitle: 'Guayaba',
      price: 20,
      gallery: [
        { src: '/images/empanadasPina.jpg', alt: 'Empanada de Guayaba guayaba filling' },
      ],
    },
  ]);
}
