var id_number = argument0
var team = real(argument1);
var xx = real(argument2);
var yy = real(argument3);
var data_index = argument4;

var grid = global.ship_grid;
var name = ds_vlookup(grid,"id_number",id_number,"name");

var new_ship = instance_create(xx,yy,global.ship_obj);   
 
get_vars_ship(new_ship,name); 
init_ship(new_ship);
new_ship.team = team;
//new_ship.pilot = "replay";
new_ship.data_index = data_index;
//create_replay_data(new_ship);


//trace("wooo");