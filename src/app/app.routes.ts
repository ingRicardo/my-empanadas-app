import { Routes } from '@angular/router';
import { Home } from './components/home/home';
import {Menu} from './components/menu/menu';
import { EmpanadasList } from './components/empanadas-list/empanadas-list';
import { CakeList } from './components/cake-list/cake-list';
export const routes: Routes = [
  { path: '', component: Home },
  { path: 'menu', component: Menu },
  { path: 'empanadas-orders', component: EmpanadasList },
  { path: 'cake-orders', component: CakeList },
  { path: '**', redirectTo: '' }
];
