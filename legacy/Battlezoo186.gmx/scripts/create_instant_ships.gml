var build_unit = argument0
var team = argument1
if mouse_x < 0 || mouse_x > room_width || mouse_y < 0  || mouse_y > room_height 
{
    
}
else
{
    var new_ship = instance_create(mouse_x,mouse_y,global.ship_obj);    
    get_vars_ship(new_ship,build_unit); 
    init_ship(new_ship);
    new_ship.team = team;
    create_replay_data(new_ship);
}

//trace("wooo");