import { Routes } from '@angular/router';
import { Home } from './components/home/home';
import {Menu} from './components/menu/menu';
import { EmpanadasList } from './components/empanadas-list/empanadas-list';
import { CakeList } from './components/cake-list/cake-list';
import { Customers } from './components/customers/customers';
export const routes: Routes = [
  { path: '', component: Home },
  { path: 'menu', component: Menu },
  { path: 'empanadas-orders', component: EmpanadasList },
  { path: 'cake-orders', component: CakeList },
  { path: 'customers', component: Customers },
  { path: '**', redirectTo: '' }
];
