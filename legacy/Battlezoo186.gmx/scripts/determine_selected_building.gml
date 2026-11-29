var m = argument0
var grid = global.building_grid

with m
{
    
    current_building = ds_vlookup(grid,"menu_place",selected_building,"name");
    current_sprite = ds_vlookup(grid,"menu_place",selected_building,"sprite");
    current_building_cost = real( ds_vlookup(grid,"menu_place",selected_building,"energy_cost") );
           
}  
  