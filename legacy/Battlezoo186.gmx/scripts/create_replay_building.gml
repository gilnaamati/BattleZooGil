var id_number = argument0
var team = real(argument1);
var xx = real(argument2);
var yy = real(argument3);
var a = real(argument4);
var data_index = argument5;
var grid = global.building_grid;
var name = ds_vlookup(grid,"id_number",id_number,"name");

var new_building = instance_create(xx,yy,obj_planet_structure);   
 
get_vars_b(new_building,name); 
init_structure(new_building);
new_building.team = team;
new_building.is_replay = true;
new_building.data_index = data_index;


new_building.my_a = a;
new_building.my_p = nearest_planet_surface(new_building);

res_current -= current_building_cost;