var planet = argument0
//var p_planets = PLANETS_PER_SIDE;
var p_planets = ds_map_find_value(global.game_data_map,"planets_per_side");
//var b_avg = BUILDING_SPOTS/PLANETS_PER_SIDE;
var b_avg = ds_map_find_value(global.game_data_map,"building_spots")/p_planets;
//var b_dev = BUILDING_P_DEV;
var b_dev = ds_map_find_value(global.game_data_map,"building_p_dev")
var r_center = room_width/2;
//var d_min = PLANETS_MIN_SPACE;
var d_min = ds_map_find_value(global.game_data_map,"planets_min_space")
var dist = 0;
var i;
var o;
var building_circ = ds_map_find_value(global.game_data_map,"building_circ")

for (i = 0; i < p_planets; i += 2)
{
    randomize();
    var dev = round(random(b_dev));
   
    var max_building = b_avg + dev;
    var size = ( max_building * building_circ ) / pi
    var building_arc = 360/max_building;
    
    dist = 0;
    while dist < d_min
    {
    
        var p_x = d_min/4 + r_center + size/2 + round(random(room_width/2 - d_min/2 - size/2));
        var p_y = size/2 + round(random(room_height - d_min/2 - size/2));
        
        if instance_number(planet) > 0
        {
            var closest_p = instance_nearest(p_x,p_y,planet);
            var center_dist = point_distance(p_x,p_y,closest_p.x,closest_p.y);
            dist = center_dist - size/2 - closest_p.size/2;
        }
        else
        {
            dist = d_min + 1;
        }
    
    }
    
    var new_p = instance_create(p_x,p_y,planet);
    new_p.size = size;
    new_p.max_building = max_building;
    new_p.building_arc = building_arc;
    
    global.right_planets[i] = new_p;
    
    var max_building = b_avg - dev;
    var size = ( max_building * BUILDING_CIRC ) / pi
    var building_arc = 360/max_building;
    
    dist = 0;
    while dist < d_min
    {
    
        var p_x = d_min/4 + r_center + size/2 + round(random(room_width/2 - d_min/2 - size/2));
        var p_y = size/2 + round(random(room_height - d_min/2 - size/2));      
        var closest_p = instance_nearest(p_x,p_y,planet);
        var center_dist = point_distance(p_x,p_y,closest_p.x,closest_p.y);
        dist = center_dist - size/2 - closest_p.size/2;
        
    }
    
    var new_p = instance_create(p_x,p_y,planet);
    new_p.size = size;
    new_p.max_building = max_building;
    new_p.building_arc = building_arc;
    
    global.right_planets[i+1] = new_p;

}

for (i = 0; i < p_planets; i += 1)
{

    var right_p = global.right_planets[i];
    var p_x = r_center - (right_p.x - r_center);
    var p_y = right_p.y;
    var max_building = right_p.max_building;
    var size = right_p.size;
    var building_arc = right_p.building_arc;

    var new_p = instance_create(p_x,p_y,planet);
    new_p.size = size;
    new_p.max_building = max_building;
    new_p.building_arc = building_arc;
    
    global.left_planets[i] = new_p;

}

with planet
{
    init_planet(self.id);
}