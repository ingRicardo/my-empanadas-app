import { Component } from '@angular/core';
import {GenerateOrder } from '../generate-order/generate-order';
import {CakeOrder} from '../cake-order/CakeOrder';
@Component({
  selector: 'app-home',
  imports: [GenerateOrder, CakeOrder],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {

}
