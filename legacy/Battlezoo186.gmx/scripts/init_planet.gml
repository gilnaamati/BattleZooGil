m = argument0;

with m
{
p_buildings = ds_map_create();
ds_map_add(p_buildings,"0",max_building);
ds_map_add(p_buildings,"1",ds_list_create());
ds_map_add(p_buildings,"2",ds_list_create());

empty_spaces = max_building;


team = 0;
planet_sprite = spr_planet_purple2;

frame = random(sprite_get_number(planet_sprite));

has_pull = true;
has_push = true;

mass = ds_map_find_value(global.game_data_map,"planet_mass"); 

range = ds_map_find_value(global.game_data_map,"planet_range"); 
push_range = 10; //atmosphere;

var planet_sprite_size = ds_map_find_value(global.game_data_map,"planet_sprite_size"); 

image_xscale = size/planet_sprite_size;
image_yscale = size/planet_sprite_size;
image_speed = 0;
image_index = frame;

planet_angle = random(360);

circ = pi * size;

    var p = self.id;
    //var planet_data_map = ds_map_create();   
    var adjacent_planet_list_ = ds_list_create();
    with obj_cube_2
    {
        var p_d = point_distance(p.x,p.y,x,y) - p.size/2 - size/2
        if p_d < 600 && p != self.id
        {
            ds_list_add(adjacent_planet_list_,self.id);
        }
        
    }
    adjacent_planet_list = adjacent_planet_list_
    //ds_map_add(planet_data_map,"adjacent_planet_list",adjacent_planet_list);
    //ds_map_add(pdm,string(self.id),planet_data_map);




}