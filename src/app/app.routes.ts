import { Routes } from '@angular/router';
import { Home } from './components/home/home';
import {Menu} from './components/menu/menu';
import { EmpanadasList } from './components/empanadas-list/empanadas-list';
export const routes: Routes = [
  { path: '', component: Home },
  { path: 'menu', component: Menu },
  { path: 'empanadas-orders', component: EmpanadasList },
  { path: '**', redirectTo: '' }
];
